<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\BillMail;
use App\Models\AuditEvent;
use App\Models\BillLineItem;
use App\Models\Customer;
use App\Models\ProductVariant;
use App\Models\SalesBill;
use App\Services\BillingService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;

class SalesController extends Controller
{
    public function __construct(private BillingService $billing) {}

    private function isAdmin($user): bool {
        return $user->role?->name === 'super_admin' ||
               (is_array($user->role?->permissions) && in_array('users', $user->role->permissions));
    }

    public function index(Request $request)
    {
        $user    = $request->user();
        $isAdmin = $this->isAdmin($user);

        $q = SalesBill::with(['customer', 'creator', 'lineItems.variant.product', 'payments'])
            ->when($request->status, fn($q, $v) => $q->where('status', $v))
            ->when($request->payment_mode, fn($q, $v) => $q->whereHas('payments', fn ($p) => $p->where('mode', $v)))
            ->when($request->customer_id, fn($q, $v) => $q->where('customer_id', $v))
            ->when($request->date_from, fn($q, $v) => $q->where('bill_date', '>=', $v))
            ->when($request->date_to, fn($q, $v) => $q->where('bill_date', '<=', $v))
            ->when($request->search, fn($q, $v) => $q->where('bill_number', 'like', "%$v%"))
            ->latest('bill_date');

        // Staff auto-scope: only see their own bills
        if (!$isAdmin) {
            $q->where('created_by', $user->id);
        } elseif ($request->created_by) {
            // Admin can filter by specific staff member
            $q->where('created_by', $request->created_by);
        }

        return response()->json($q->paginate($request->per_page ?? 20));
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'customer_id'       => 'nullable|exists:customers,id',
            'is_walk_in'        => 'boolean',
            'walk_in_name'      => 'nullable|required_without:customer_id|string|max:150',
            'walk_in_phone'     => ['nullable', 'string', 'regex:/^\+\d{6,15}$/'],
            'customer_email'    => 'nullable|email:filter|max:150',
            'send_email'        => 'boolean',
            'bill_date'         => 'required|date',
            'discount_amount'   => 'numeric|min:0',
            'discount_reason'   => 'nullable|string|max:150',
            'notes'             => 'nullable|string',
            'payment_mode'      => 'nullable|in:cash,card,upi,cheque,bank_transfer,other',
            'amount_paid'       => 'nullable|numeric|min:0',
            'payment_reference' => 'nullable|string|max:100',
            'items'             => 'required|array|min:1',
            'items.*.variant_id'      => 'required|exists:product_variants,id',
            'items.*.quantity'        => 'required|integer|min:1',
            'items.*.unit_price'      => 'required|numeric|min:0',
            'items.*.discount_percent'=> 'numeric|min:0|max:100',
            'items.*.tax_rate'        => 'numeric|min:0',
        ], [
            'walk_in_name.required_without' => 'Customer name is required.',
            'walk_in_phone.regex'           => 'Enter a valid mobile number with country code.',
            'customer_email.email'          => 'Enter a valid email address.',
        ]);

        $user  = $request->user();
        $email = isset($data['customer_email']) ? strtolower(trim($data['customer_email'])) : null;

        $bill = DB::transaction(function () use ($data, $user, $email) {
            // A new / walk-in customer with a mobile number is saved as a customer (or matched to an
            // existing one with the same number), so the next visit can use the "Existing" lookup.
            $customer = !empty($data['customer_id']) ? Customer::find($data['customer_id']) : null;
            if (!$customer && !empty($data['walk_in_phone'])) {
                $customer = Customer::wherePhone($data['walk_in_phone'])->first();
                if (!$customer) {
                    $customer = Customer::create([
                        'created_by' => $user->id,
                        'name'       => trim($data['walk_in_name']),
                        'phone'      => $data['walk_in_phone'],
                        'email'      => $email,
                    ]);
                    AuditEvent::log('crm', 'create_customer', $customer, null, $user);
                }
            }
            if ($customer && $email && !$customer->email) {
                $customer->update(['email' => $email]);
            }

            $bill = SalesBill::create([
                'customer_id'     => $customer?->id,
                'created_by'      => $user->id,
                'bill_number'     => $this->billing->generateBillNumber(),
                'bill_date'       => $data['bill_date'],
                'discount_amount' => $data['discount_amount'] ?? 0,
                'discount_reason' => $data['discount_reason'] ?? null,
                'notes'           => $data['notes'] ?? null,
                'is_walk_in'      => !$customer,
                'walk_in_name'    => $customer ? null : ($data['walk_in_name'] ?? null),
                'walk_in_phone'   => $customer?->phone ?? ($data['walk_in_phone'] ?? null),
                'customer_email'  => $email ?: $customer?->email,
                'status'          => 'draft',
            ]);

            $subtotal = 0;
            $taxTotal = 0;

            foreach ($data['items'] as $item) {
                $discAmt  = $item['unit_price'] * $item['quantity'] * (($item['discount_percent'] ?? 0) / 100);
                $lineBase = ($item['unit_price'] * $item['quantity']) - $discAmt;
                $taxAmt   = $lineBase * (($item['tax_rate'] ?? 0) / 100);
                $lineTotal = $lineBase + $taxAmt;

                BillLineItem::create([
                    'bill_id'          => $bill->id,
                    'variant_id'       => $item['variant_id'],
                    'quantity'         => $item['quantity'],
                    'unit_price'       => $item['unit_price'],
                    'discount_percent' => $item['discount_percent'] ?? 0,
                    'discount_amount'  => $discAmt,
                    'tax_rate'         => $item['tax_rate'] ?? 0,
                    'tax_amount'       => $taxAmt,
                    'line_total'       => $lineTotal,
                ]);

                $subtotal += $lineBase;
                $taxTotal += $taxAmt;
            }

            $billDiscount = round((float) ($data['discount_amount'] ?? 0), 2);
            if ($billDiscount > round($subtotal + $taxTotal, 2)) {
                throw \Illuminate\Validation\ValidationException::withMessages([
                    'discount_amount' => ['The discount cannot be more than the bill amount.'],
                ]);
            }
            $total = max(0, $subtotal + $taxTotal - $billDiscount);
            $bill->update([
                'subtotal'     => $subtotal,
                'tax_amount'   => $taxTotal,
                'total_amount' => $total,
                'status'       => 'posted',
                'posted_at'    => now(),
            ]);
            AuditEvent::log('sale', 'bill_posted', $bill, null, $user);

            // Record what was received now; anything above the total is change handed back.
            $paid = min((float) ($data['amount_paid'] ?? 0), $total);
            if ($paid > 0) {
                $this->billing->recordPayment($bill, [
                    'mode'         => $data['payment_mode'] ?? 'cash',
                    'amount'       => round($paid, 2),
                    'reference'    => $data['payment_reference'] ?? null,
                    'payment_date' => $data['bill_date'],
                ]);
            }

            return $bill->fresh();
        });

        $emailResult = ['status' => 'skipped', 'to' => $bill->customer_email];
        if (($data['send_email'] ?? false) && $bill->customer_email) {
            $emailResult = $this->sendBillEmail($bill);
        }

        return response()->json(
            $bill->load(['customer', 'lineItems.variant.product', 'payments'])->toArray() + ['email' => $emailResult],
            201
        );
    }

    /** POST sales/{salesBill}/email — (re)send the bill to the customer, optionally to a new address. */
    public function email(Request $request, SalesBill $salesBill)
    {
        $data = $request->validate(['email' => 'nullable|email:filter|max:150']);
        $user = $request->user();
        if (!$this->isAdmin($user) && $salesBill->created_by !== $user->id) {
            return response()->json(['message' => 'You can only email your own bills.'], 403);
        }

        if (!empty($data['email'])) {
            $email = strtolower(trim($data['email']));
            $salesBill->update(['customer_email' => $email]);
            if ($salesBill->customer && !$salesBill->customer->email) {
                $salesBill->customer->update(['email' => $email]);
            }
        }
        if (!$salesBill->customer_email) {
            return response()->json(['message' => 'Add an email address for this customer first.'], 422);
        }

        $result = $this->sendBillEmail($salesBill);
        if ($result['status'] !== 'sent') {
            return response()->json(['message' => 'The bill could not be emailed. Check the mail settings on the server.', 'email' => $result], 502);
        }
        return response()->json(['message' => "Bill emailed to {$result['to']}.", 'email' => $result]);
    }

    private function sendBillEmail(SalesBill $bill): array
    {
        try {
            Mail::to($bill->customer_email)->send(new BillMail($bill));
            $bill->forceFill(['emailed_at' => now()])->save();
            AuditEvent::log('sale', 'bill_emailed', $bill, ['after' => ['to' => $bill->customer_email]]);
            return ['status' => 'sent', 'to' => $bill->customer_email];
        } catch (\Throwable $e) {
            report($e);
            return ['status' => 'failed', 'to' => $bill->customer_email];
        }
    }

    public function show(SalesBill $salesBill)
    {
        return response()->json(
            $salesBill->load(['customer', 'creator', 'voider:id,name', 'lineItems.variant.product', 'payments.receiver:id,name', 'returns', 'refunds'])
        );
    }

    public function post(SalesBill $salesBill)
    {
        $bill = $this->billing->postBill($salesBill);
        return response()->json($bill->load(['lineItems.variant', 'payments']));
    }

    public function void(Request $request, SalesBill $salesBill)
    {
        if (!$this->isAdmin($request->user())) {
            return response()->json(['message' => 'Only administrators can void bills.'], 403);
        }
        $request->validate(['reason' => 'required|string|min:3|max:255'], ['reason.required' => 'Give a reason for voiding this bill.']);
        try {
            $this->billing->voidBill($salesBill, trim($request->reason));
        } catch (\RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
        return response()->json(['message' => "Bill {$salesBill->bill_number} voided."]);
    }

    /** POST sales/{salesBill}/restore — undo a void (admins only). */
    public function restore(Request $request, SalesBill $salesBill)
    {
        if (!$this->isAdmin($request->user())) {
            return response()->json(['message' => 'Only administrators can restore voided bills.'], 403);
        }
        $request->validate(['reason' => 'required|string|min:3|max:255'], ['reason.required' => 'Give a reason for restoring this bill.']);
        try {
            $bill = $this->billing->restoreBill($salesBill, trim($request->reason));
        } catch (\RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
        return response()->json(['message' => "Bill {$bill->bill_number} restored.", 'bill' => $bill]);
    }

    public function addPayment(Request $request, SalesBill $salesBill)
    {
        $data = $request->validate([
            'mode'         => 'required|in:cash,upi,card,bank_transfer,cheque,other',
            'amount'       => 'required|numeric|min:0.01',
            'reference'    => 'nullable|string',
            'payment_date' => 'nullable|date',
            'notes'        => 'nullable|string',
        ]);

        if (in_array($salesBill->status, ['void', 'draft', 'refunded'])) {
            return response()->json(['message' => 'Payments can only be recorded on active bills.'], 422);
        }
        $due = round((float) $salesBill->total_amount - (float) $salesBill->amount_paid, 2);
        if ($due <= 0) {
            return response()->json(['message' => 'This bill is already fully paid.'], 422);
        }
        if (round((float) $data['amount'], 2) > $due) {
            return response()->json(['message' => 'The payment is more than the balance due (₹' . number_format($due, 2) . ').'], 422);
        }
        $data['payment_date'] = $data['payment_date'] ?? now('Asia/Kolkata')->toDateString();

        $payment = $this->billing->recordPayment($salesBill, $data);
        return response()->json($payment, 201);
    }
}
