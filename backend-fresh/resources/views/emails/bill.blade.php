@php
  $money = fn ($n) => '₹' . number_format((float) $n, 2);
  $modes = ['cash' => 'Cash', 'card' => 'Card', 'upi' => 'UPI', 'cheque' => 'Cheque', 'bank_transfer' => 'Bank transfer', 'other' => 'Other'];
  $due = max(0, (float) $bill->total_amount - (float) $bill->amount_paid);
  $gross    = $bill->lineItems->sum(fn ($li) => (float) $li->unit_price * $li->quantity);
  $itemDisc = (float) $bill->lineItems->sum('discount_amount');
  $billDisc = (float) $bill->discount_amount;
  $saved    = $itemDisc + $billDisc;
@endphp
<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Bill {{ $bill->bill_number }}</title></head>
<body style="margin:0;padding:0;background:#f4f1ea;font-family:Helvetica,Arial,sans-serif;color:#0b1424;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f1ea;padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:12px;overflow:hidden;">
  <tr><td style="background:#0b1424;padding:24px 28px;color:#f4f1ea;">
    <div style="font-size:22px;letter-spacing:1px;">{{ $shop['name'] }}</div>
    <div style="font-size:12px;opacity:.75;margin-top:4px;">Tax invoice / Bill</div>
  </td></tr>

  <tr><td style="padding:24px 28px 8px;">
    <p style="margin:0 0 12px;font-size:15px;">Dear {{ $customerName }},</p>
    <p style="margin:0;font-size:14px;line-height:1.6;color:#45506a;">Thank you for shopping with us. Here is a copy of your bill.</p>
  </td></tr>

  <tr><td style="padding:12px 28px;">
    <table role="presentation" width="100%" style="font-size:13px;color:#45506a;">
      <tr><td>Bill no.</td><td align="right" style="color:#0b1424;font-weight:bold;">{{ $bill->bill_number }}</td></tr>
      <tr><td>Date</td><td align="right" style="color:#0b1424;">{{ $bill->bill_date?->format('d M Y') }}</td></tr>
    </table>
  </td></tr>

  <tr><td style="padding:8px 28px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:13px;border-collapse:collapse;">
      <tr style="color:#7a8399;text-align:left;">
        <th style="padding:8px 0;border-bottom:1px solid #e6e1d6;font-weight:normal;">Item</th>
        <th style="padding:8px 0;border-bottom:1px solid #e6e1d6;font-weight:normal;text-align:center;">Qty</th>
        <th style="padding:8px 0;border-bottom:1px solid #e6e1d6;font-weight:normal;text-align:right;">Amount</th>
      </tr>
      @foreach ($bill->lineItems as $li)
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #f0ece3;">
          {{ $li->variant?->product?->name ?? 'Item' }}
          <div style="font-size:11px;color:#7a8399;">
            {{ collect([$li->variant?->size, $li->variant?->color])->filter()->join(' · ') }}
            @if ((float) $li->discount_percent > 0) · {{ rtrim(rtrim(number_format((float) $li->discount_percent, 2), '0'), '.') }}% off @endif
          </div>
        </td>
        <td style="padding:10px 0;border-bottom:1px solid #f0ece3;text-align:center;">{{ $li->quantity }}</td>
        <td style="padding:10px 0;border-bottom:1px solid #f0ece3;text-align:right;">
          {{ $money($li->line_total) }}
          @if ((float) $li->discount_amount > 0)
            <div style="font-size:11px;color:#7a8399;"><s>{{ $money((float) $li->unit_price * $li->quantity) }}</s></div>
          @endif
        </td>
      </tr>
      @endforeach
    </table>
  </td></tr>

  <tr><td style="padding:8px 28px 20px;">
    <table role="presentation" width="100%" style="font-size:13px;">
      @if ($saved > 0)
      <tr><td style="color:#7a8399;">Items total</td><td align="right">{{ $money($gross) }}</td></tr>
      @endif
      @if ($itemDisc > 0)
      <tr><td style="color:#b3261e;">Item discounts</td><td align="right" style="color:#b3261e;">− {{ $money($itemDisc) }}</td></tr>
      @endif
      @if ($billDisc > 0)
      <tr><td style="color:#b3261e;">Discount{{ $bill->discount_reason ? ' (' . $bill->discount_reason . ')' : '' }}</td><td align="right" style="color:#b3261e;">− {{ $money($billDisc) }}</td></tr>
      @endif
      <tr><td style="font-size:16px;font-weight:bold;padding-top:6px;">Total</td><td align="right" style="font-size:16px;font-weight:bold;padding-top:6px;">{{ $money($bill->total_amount) }}</td></tr>
      @if ($saved > 0)
      <tr><td colspan="2" align="right" style="color:#2e7d4f;font-size:12px;padding-bottom:4px;">You saved {{ $money($saved) }}</td></tr>
      @endif
      @foreach ($bill->payments as $p)
      <tr><td style="color:#2e7d4f;">Paid · {{ $modes[$p->mode] ?? ucfirst($p->mode) }}</td><td align="right" style="color:#2e7d4f;">{{ $money($p->amount) }}</td></tr>
      @endforeach
      @if ($due > 0)
      <tr><td style="color:#b3261e;font-weight:bold;">Balance due</td><td align="right" style="color:#b3261e;font-weight:bold;">{{ $money($due) }}</td></tr>
      @endif
    </table>
  </td></tr>

  <tr><td style="background:#faf8f3;padding:18px 28px;font-size:12px;color:#7a8399;line-height:1.6;">
    {{ $shop['name'] }}@if ($shop['address'])<br>{{ $shop['address'] }}@endif
    @if ($shop['phone'])<br>Phone: {{ $shop['phone'] }}@endif
    @if ($shop['email'])<br>{{ $shop['email'] }}@endif
  </td></tr>
</table>
</td></tr>
</table>
</body>
</html>
