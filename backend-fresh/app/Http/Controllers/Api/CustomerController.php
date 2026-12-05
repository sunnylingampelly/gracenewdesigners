<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\AuditEvent;
use Illuminate\Http\Request;

class CustomerController extends Controller
{
    public function index(Request $request)
    {
        $q = Customer::withCount('bills')
            ->orderByDesc('created_at');

        if ($search = $request->query('search')) {
            $q->where(function ($q) use ($search) {
                $q->where('name', 'like', "%$search%")
                  ->orWhere('phone', 'like', "%$search%")
                  ->orWhere('email', 'like', "%$search%");
            });
        }

        return $q->paginate(25);
    }

    /**
     * GET customers/lookup?country_code=+91&number=9876543210
     * Finds the customer for a mobile number, for the billing screen.
     */
    public function lookup(Request $request)
    {
        $data = $request->validate([
            'country_code' => ['required', 'regex:/^\+\d{1,4}$/'],
            'number'       => ['required', 'regex:/^\d{4,14}$/'],
        ]);
        $national = ltrim($data['number'], '0');
        $e164     = $data['country_code'] . $national;

        $matches = Customer::wherePhone($e164, $national)
            ->withCount('bills')
            ->withSum(['bills as total_spent' => fn ($q) => $q->where('status', '!=', 'void')], 'total_amount')
            ->with(['bills' => fn ($q) => $q->where('status', '!=', 'void')->latest('bill_date')->latest('id')->limit(1)])
            ->orderByDesc('updated_at')
            ->limit(5)
            ->get();

        // Prefer the number saved with this exact country code over a bare national-number match.
        $digits = preg_replace('/\D/', '', $e164);
        $exact  = $matches->first(fn ($c) => preg_replace('/\D/', '', (string) $c->phone) === $digits);
        $customer = $exact ?? $matches->first();

        if (!$customer) {
            return response()->json(['customer' => null]);
        }

        $last = $customer->bills->first();
        return response()->json([
            'customer' => [
                'id'          => $customer->id,
                'name'        => $customer->name,
                'phone'       => $customer->phone,
                'email'       => $customer->email,
                'address'     => $customer->address,
                'notes'       => $customer->notes,
                'bills_count' => $customer->bills_count,
                'total_spent' => (float) ($customer->total_spent ?? 0),
                'last_bill'   => $last ? [
                    'id' => $last->id, 'bill_number' => $last->bill_number,
                    'bill_date' => $last->bill_date?->toDateString(), 'total_amount' => (float) $last->total_amount,
                ] : null,
                'since'       => $customer->created_at?->toDateString(),
            ],
            'other_matches' => max(0, $matches->count() - 1),
        ]);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'name'               => 'required|string|max:150',
            'phone'              => 'required|string|max:20',
            'email'              => 'nullable|email|max:150',
            'address'            => 'nullable|string',
            'preferred_contact'  => 'nullable|in:phone,whatsapp,email',
            'marketing_consent'  => 'boolean',
            'notes'              => 'nullable|string',
        ]);

        $customer = Customer::create($data + ['created_by' => $request->user()->id]);
        AuditEvent::log('crm', 'create_customer', $customer, null, $request->user());

        return response()->json($customer, 201);
    }

    public function show(Customer $customer)
    {
        return $customer->load([
            'bills' => fn($q) => $q->orderByDesc('bill_date')->limit(20),
        ]);
    }

    public function update(Request $request, Customer $customer)
    {
        $data = $request->validate([
            'name'              => 'sometimes|string|max:150',
            'phone'             => 'sometimes|string|max:20',
            'email'             => 'nullable|email|max:150',
            'address'           => 'nullable|string',
            'preferred_contact' => 'nullable|in:phone,whatsapp,email',
            'marketing_consent' => 'boolean',
            'notes'             => 'nullable|string',
        ]);

        $customer->update($data);
        AuditEvent::log('crm', 'update_customer', $customer, null, $request->user());

        return $customer;
    }

    public function measurements(Request $request, Customer $customer)
    {
        $data = $request->validate([
            'measurements' => 'required|array',
        ]);

        $customer->update(['measurements' => $data['measurements']]);
        AuditEvent::log('crm', 'update_measurements', $customer, null, $request->user());

        return $customer;
    }
}
