{{ $shop['name'] }} — e-bill

Thank you{{ $firstName ? ', ' . $firstName : '' }}. Here is a copy of your bill.

Bill no.: {{ $bill->bill_number }}
Date:     {{ $bill->bill_date?->format('d M Y') }}
Status:   {{ $status[0] }}

@foreach ($bill->lineItems as $li)
- {{ $li->variant?->product?->name ?? 'Item' }}{{ $li->variant?->size ? ' (Size ' . $li->variant->size . ')' : '' }}: {{ $li->quantity }} x {{ $money($li->unit_price) }}{{ (float) $li->discount_amount > 0 ? ' − ' . $money($li->discount_amount) . ' off' : '' }} = {{ $money($li->line_total) }}
@endforeach

@if ($saved > 0)
Items total:    {{ $money($gross) }}
@endif
@if ($itemDisc > 0)
Item discounts: − {{ $money($itemDisc) }}
@endif
@if ($billDisc > 0)
Discount{{ $bill->discount_reason ? ' (' . $bill->discount_reason . ')' : '' }}: − {{ $money($billDisc) }}
@endif
TOTAL:          {{ $money($bill->total_amount) }}
@if ($saved > 0)
You saved {{ $money($saved) }}.
@endif
@foreach ($bill->payments as $p)
Paid ({{ $modes[$p->mode] ?? ucfirst($p->mode) }}): {{ $money($p->amount) }}
@endforeach
@if ($due > 0)
Balance due:    {{ $money($due) }}
@endif

{{ $shop['name'] }}
@if ($shop['address']){{ $shop['address'] }}
@endif
@if ($shop['hours']){{ $shop['hours'] }}
@endif
@if ($shop['phone'])Phone: {{ $shop['phone'] }}
@endif
@if ($shop['whatsapp'])WhatsApp: {{ $shop['whatsapp'] }}
@endif
{{ $shop['site'] }}
