<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Lead;
use App\Models\Customer;
use App\Models\AuditEvent;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class LeadController extends Controller
{
    public function index(Request $request)
    {
        $q = Lead::with(['customer', 'assignee'])
            ->orderByDesc('created_at');

        if ($status = $request->query('status')) {
            $q->where('status', $status);
        }

        if ($search = $request->query('search')) {
            $q->where(fn ($q) => $q->where('name', 'like', "%$search%")
                ->orWhere('phone', 'like', "%$search%")
                ->orWhereHas('customer', fn ($c) => $c->where('name', 'like', "%$search%")->orWhere('phone', 'like', "%$search%")));
        }

        return $q->paginate(25);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'customer_id'     => 'nullable|exists:customers,id',
            'name'            => 'required_without:customer_id|nullable|string|max:150',
            'phone'           => ['nullable', 'string', 'max:20', 'regex:/^\+?[\d\s\-()]{6,20}$/'],
            'email'           => 'nullable|email:filter|max:150',
            'occasion'        => 'nullable|string|max:150',
            'source'          => 'nullable|in:walk_in,referral,instagram,whatsapp,google,website,other',
            'notes'           => 'nullable|string',
            'follow_up_date'  => 'nullable|date',
            'assigned_to'     => 'nullable|exists:users,id',
            'budget'          => 'nullable|numeric|min:0',
        ], [
            'name.required_without' => 'Name is required.',
            'phone.regex'           => 'Enter a valid mobile number.',
        ]);

        $user = $request->user();
        $lead = DB::transaction(function () use ($data, $user) {
            // Link the lead to the customer with this number, or save them as a new customer.
            $customer = !empty($data['customer_id']) ? Customer::find($data['customer_id']) : null;
            if (!$customer && !empty($data['phone'])) {
                $phone = CustomerController::normalisePhone($data['phone']);
                $customer = Customer::wherePhone($phone)->first() ?? Customer::create([
                    'created_by' => $user->id,
                    'name'       => trim($data['name']),
                    'phone'      => $phone,
                    'email'      => $data['email'] ?? null,
                ]);
            }

            return Lead::create([
                'customer_id'    => $customer?->id,
                'created_by'     => $user->id,
                'assigned_to'    => $data['assigned_to'] ?? null,
                'name'           => $customer?->name ?? trim($data['name']),
                'phone'          => $customer?->phone ?? ($data['phone'] ?? null),
                'email'          => $data['email'] ?? $customer?->email,
                'status'         => 'new',
                'source'         => $data['source'] ?? null,
                'occasion'       => $data['occasion'] ?? null,
                'notes'          => $data['notes'] ?? null,
                'follow_up_date' => $data['follow_up_date'] ?? null,
                'budget'         => $data['budget'] ?? null,
            ]);
        });
        AuditEvent::log('crm', 'create_lead', $lead, null, $user);

        return response()->json($lead->load('customer'), 201);
    }

    public function show(Lead $lead)
    {
        return $lead->load(['customer', 'assignedTo', 'convertedBill']);
    }

    public function update(Request $request, Lead $lead)
    {
        $data = $request->validate([
            'status'          => 'sometimes|in:new,contacted,qualified,consultation_planned,quote_shared,follow_up,won,lost,not_proceeding',
            'occasion'        => 'nullable|string|max:150',
            'notes'           => 'nullable|string',
            'follow_up_date'  => 'nullable|date',
            'assigned_to'     => 'nullable|exists:users,id',
            'budget'          => 'nullable|numeric|min:0',
        ]);

        $lead->update($data);
        AuditEvent::log('crm', 'update_lead', $lead, isset($data['status']) ? ['after' => ['status' => $data['status']]] : null, $request->user());

        return $lead;
    }

    public function convert(Request $request, Lead $lead)
    {
        if ($lead->status === 'won') {
            return response()->json(['message' => 'Lead already converted.'], 422);
        }

        $lead->update(['status' => 'won']);
        AuditEvent::log('crm', 'convert_lead', $lead, null, $request->user());

        return response()->json(['message' => 'Lead marked as won. Create a bill from Sales.']);
    }
}
