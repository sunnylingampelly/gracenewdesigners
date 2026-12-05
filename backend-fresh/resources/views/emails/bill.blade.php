{{--
  Customer e-bill. Email-safe: table layout, inline styles, web fonts with Georgia/Arial fallbacks.
  Palette from the storefront: ink #0B1424, ivory #F8F5EF, gold #B8925A, peacock #1565C0, stone #6E6A62, hair #E2DCD0.
--}}
@php
  $serif = "'Cormorant Garamond', Georgia, 'Times New Roman', serif";
  $sans  = "'DM Sans', 'Helvetica Neue', Helvetica, Arial, sans-serif";
@endphp
<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="x-apple-disable-message-reformatting">
  <meta name="color-scheme" content="light only">
  <meta name="supported-color-schemes" content="light">
  <title>Bill {{ $bill->bill_number }} · {{ $shop['name'] }}</title>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&family=DM+Sans:wght@400;500;600&display=swap" rel="stylesheet">
  <style>
    body { margin:0 !important; padding:0 !important; width:100% !important; }
    a { color:#1565C0; }
    @media only screen and (max-width:620px) {
      .container { width:100% !important; }
      .px { padding-left:22px !important; padding-right:22px !important; }
      .stack { display:block !important; width:100% !important; text-align:left !important; }
      .stack-pad { padding:10px 16px !important; }
      .hero { font-size:30px !important; line-height:36px !important; }
      .btn-cell { display:block !important; width:100% !important; padding:0 0 10px 0 !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background:#F1ECE2;">
  {{-- Inbox preview text --}}
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:#F1ECE2;opacity:0;">
    Bill {{ $bill->bill_number }} · {{ $money($bill->total_amount) }}@if ($saved > 0) · you saved {{ $money($saved) }}@endif. Thank you for choosing {{ $shop['name'] }}.
    &#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;
  </div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F1ECE2;">
    <tr><td align="center" style="padding:28px 12px 40px;">

      <table role="presentation" class="container" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;">

        {{-- ── Masthead ── --}}
        <tr><td align="center" class="px" style="background:#0B1424;border-radius:14px 14px 0 0;padding:34px 40px 28px;">
          <img src="{{ $shop['logo'] }}" width="84" alt="" style="display:block;width:84px;height:auto;border:0;margin:0 auto 14px;">
          <div style="font-family:{!! $serif !!};font-size:26px;line-height:30px;letter-spacing:4px;text-transform:uppercase;color:#F8F5EF;">{{ $shop['name'] }}</div>
          @if ($shop['tagline'])
            <div style="font-family:{!! $sans !!};font-size:10px;line-height:16px;letter-spacing:3px;text-transform:uppercase;color:#D8C29C;margin-top:8px;">{{ $shop['tagline'] }}</div>
          @endif
        </td></tr>
        <tr><td style="background:#B8925A;height:3px;line-height:3px;font-size:0;">&nbsp;</td></tr>

        {{-- ── Greeting ── --}}
        <tr><td class="px" style="background:#FFFFFF;padding:40px 48px 8px;">
          <div style="font-family:{!! $sans !!};font-size:10px;letter-spacing:3px;text-transform:uppercase;color:#B8925A;margin-bottom:10px;">Your e-bill</div>
          <div class="hero" style="font-family:{!! $serif !!};font-size:36px;line-height:42px;color:#0B1424;font-weight:500;">
            Thank you{{ $firstName ? ', ' . $firstName : '' }}.
          </div>
          <p style="font-family:{!! $sans !!};font-size:15px;line-height:24px;color:#4A4E5A;margin:14px 0 0;">
            It was a pleasure dressing you. Here is a copy of your bill — keep it handy for fittings, alterations or exchanges.
          </p>
        </td></tr>

        {{-- ── Bill facts ── --}}
        <tr><td class="px" style="background:#FFFFFF;padding:26px 48px 6px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F8F5EF;border:1px solid #E2DCD0;border-radius:10px;">
            <tr>
              <td class="stack stack-pad" width="36%" style="padding:16px 18px;font-family:{!! $sans !!};">
                <div style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:#6E6A62;">Bill no.</div>
                <div style="font-size:15px;color:#0B1424;font-weight:600;margin-top:4px;">{{ $bill->bill_number }}</div>
              </td>
              <td class="stack stack-pad" width="30%" style="padding:16px 18px;font-family:{!! $sans !!};">
                <div style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:#6E6A62;">Date</div>
                <div style="font-size:15px;color:#0B1424;margin-top:4px;">{{ $bill->bill_date?->format('d M Y') }}</div>
              </td>
              <td class="stack stack-pad" width="34%" align="right" style="padding:16px 18px;font-family:{!! $sans !!};">
                <span style="display:inline-block;padding:6px 12px;border-radius:999px;background:{{ $status[2] }};color:{{ $status[1] }};font-size:11px;font-weight:600;letter-spacing:1px;text-transform:uppercase;">{{ $status[0] }}</span>
              </td>
            </tr>
          </table>
        </td></tr>

        {{-- ── Items ── --}}
        <tr><td class="px" style="background:#FFFFFF;padding:28px 48px 0;">
          <div style="font-family:{!! $serif !!};font-size:22px;color:#0B1424;padding-bottom:10px;border-bottom:1px solid #0B1424;">Your pieces</div>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
            @foreach ($bill->lineItems as $li)
              @php
                $lineGross = (float) $li->unit_price * $li->quantity;
                $variant   = collect([$li->variant?->size ? 'Size ' . $li->variant->size : null, $li->variant?->color])->filter()->join(' · ');
              @endphp
              <tr>
                <td style="padding:16px 0;border-bottom:1px solid #EFEAE0;font-family:{!! $sans !!};vertical-align:top;">
                  <div style="font-family:{!! $serif !!};font-size:19px;line-height:24px;color:#0B1424;">{{ $li->variant?->product?->name ?? 'Item' }}</div>
                  <div style="font-size:12px;line-height:18px;color:#6E6A62;margin-top:3px;">
                    {{ $li->quantity }} × {{ $money($li->unit_price) }}@if ($variant) &nbsp;·&nbsp; {{ $variant }}@endif
                  </div>
                  @if ((float) $li->discount_amount > 0)
                    <div style="font-size:12px;line-height:18px;color:#B3261E;margin-top:2px;">
                      {{ rtrim(rtrim(number_format((float) $li->discount_percent, 2), '0'), '.') }}% off · − {{ $money($li->discount_amount) }}
                    </div>
                  @endif
                </td>
                <td align="right" style="padding:16px 0 16px 12px;border-bottom:1px solid #EFEAE0;font-family:{!! $sans !!};vertical-align:top;white-space:nowrap;">
                  @if ((float) $li->discount_amount > 0)
                    <div style="font-size:12px;color:#A39E94;text-decoration:line-through;">{{ $money($lineGross) }}</div>
                  @endif
                  <div style="font-size:15px;color:#0B1424;font-weight:600;">{{ $money($li->line_total) }}</div>
                </td>
              </tr>
            @endforeach
          </table>
        </td></tr>

        {{-- ── Totals ── --}}
        <tr><td class="px" style="background:#FFFFFF;padding:18px 48px 10px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="font-family:{!! $sans !!};font-size:14px;line-height:20px;">
            @if ($saved > 0)
              <tr><td style="padding:4px 0;color:#6E6A62;">Items total</td><td align="right" style="padding:4px 0;color:#0B1424;">{{ $money($gross) }}</td></tr>
            @endif
            @if ($itemDisc > 0)
              <tr><td style="padding:4px 0;color:#6E6A62;">Item discounts</td><td align="right" style="padding:4px 0;color:#B3261E;">− {{ $money($itemDisc) }}</td></tr>
            @endif
            @if ($billDisc > 0)
              <tr>
                <td style="padding:4px 0;color:#6E6A62;">Discount{!! $bill->discount_reason ? '<span style="color:#A39E94;"> · ' . e($bill->discount_reason) . '</span>' : '' !!}</td>
                <td align="right" style="padding:4px 0;color:#B3261E;">− {{ $money($billDisc) }}</td>
              </tr>
            @endif
            @if ((float) $bill->tax_amount > 0)
              <tr><td style="padding:4px 0;color:#6E6A62;">Tax</td><td align="right" style="padding:4px 0;color:#0B1424;">{{ $money($bill->tax_amount) }}</td></tr>
            @endif
            <tr><td colspan="2" style="padding:10px 0 0;"><div style="border-top:1px solid #B8925A;height:1px;line-height:1px;font-size:0;">&nbsp;</div></td></tr>
            <tr>
              <td style="padding:12px 0 4px;font-family:{!! $serif !!};font-size:22px;color:#0B1424;">Total</td>
              <td align="right" style="padding:12px 0 4px;font-family:{!! $serif !!};font-size:28px;color:#0B1424;font-weight:600;white-space:nowrap;">{{ $money($bill->total_amount) }}</td>
            </tr>
            @if ($saved > 0)
              <tr><td colspan="2" align="right" style="padding:2px 0 10px;">
                <span style="display:inline-block;padding:5px 12px;border-radius:999px;background:#E8F3EC;color:#2E7D4F;font-size:12px;font-weight:600;">You saved {{ $money($saved) }}</span>
              </td></tr>
            @endif
            @foreach ($bill->payments as $p)
              <tr>
                <td style="padding:4px 0;color:#6E6A62;">Paid · {{ $modes[$p->mode] ?? ucfirst($p->mode) }}@if ($p->reference)<span style="color:#A39E94;"> · {{ $p->reference }}</span>@endif</td>
                <td align="right" style="padding:4px 0;color:#2E7D4F;">{{ $money($p->amount) }}</td>
              </tr>
            @endforeach
            @if ($due > 0)
              <tr>
                <td style="padding:8px 0 4px;color:#B3261E;font-weight:600;">Balance due</td>
                <td align="right" style="padding:8px 0 4px;color:#B3261E;font-weight:600;">{{ $money($due) }}</td>
              </tr>
            @endif
          </table>
        </td></tr>

        {{-- ── Actions ── --}}
        @if ($shop['whatsapp'] || $shop['map'])
        <tr><td class="px" style="background:#FFFFFF;padding:22px 48px 38px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              @if ($shop['whatsapp'])
              <td class="btn-cell" width="50%" style="padding-right:6px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
                  <td align="center" style="background:#0B1424;border-radius:8px;">
                    <a href="{{ $shop['whatsapp'] }}" style="display:block;padding:14px 18px;font-family:{!! $sans !!};font-size:12px;font-weight:600;letter-spacing:2px;text-transform:uppercase;color:#F8F5EF;text-decoration:none;">Chat on WhatsApp</a>
                  </td>
                </tr></table>
              </td>
              @endif
              @if ($shop['map'])
              <td class="btn-cell" width="50%" style="padding-left:6px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
                  <td align="center" style="border:1px solid #B8925A;border-radius:8px;">
                    <a href="{{ $shop['map'] }}" style="display:block;padding:13px 18px;font-family:{!! $sans !!};font-size:12px;font-weight:600;letter-spacing:2px;text-transform:uppercase;color:#0B1424;text-decoration:none;">Visit the atelier</a>
                  </td>
                </tr></table>
              </td>
              @endif
            </tr>
          </table>
        </td></tr>
        @else
        <tr><td style="background:#FFFFFF;height:28px;font-size:0;line-height:0;">&nbsp;</td></tr>
        @endif

        {{-- ── Store details ── --}}
        <tr><td class="px" style="background:#F8F5EF;border-top:1px solid #E2DCD0;padding:26px 48px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="font-family:{!! $sans !!};font-size:13px;line-height:20px;color:#4A4E5A;">
            <tr>
              <td class="stack" width="55%" style="vertical-align:top;padding:0 16px 12px 0;">
                <div style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:#B8925A;margin-bottom:6px;">The atelier</div>
                @if ($shop['address']){!! nl2br(e($shop['address'])) !!}<br>@endif
                @if ($shop['hours'])<span style="color:#6E6A62;">{{ $shop['hours'] }}</span>@endif
              </td>
              <td class="stack" width="45%" style="vertical-align:top;">
                <div style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:#B8925A;margin-bottom:6px;">Get in touch</div>
                @if ($shop['phone'])<a href="{{ $shop['tel'] }}" style="color:#0B1424;text-decoration:none;">{{ $shop['phone'] }}</a><br>@endif
                @if ($shop['email'])<a href="mailto:{{ $shop['email'] }}" style="color:#0B1424;text-decoration:none;">{{ $shop['email'] }}</a><br>@endif
                <a href="{{ $shop['site'] }}" style="color:#1565C0;text-decoration:none;">{{ preg_replace('#^https?://#', '', $shop['site']) }}</a>
              </td>
            </tr>
          </table>
        </td></tr>

        {{-- ── Footer ── --}}
        <tr><td align="center" class="px" style="background:#0B1424;border-radius:0 0 14px 14px;padding:24px 40px;">
          @if (count($shop['social']))
            <div style="font-family:{!! $sans !!};font-size:11px;letter-spacing:2px;text-transform:uppercase;margin-bottom:12px;">
              @foreach ($shop['social'] as $label => $url)
                <a href="{{ $url }}" style="color:#D8C29C;text-decoration:none;">{{ $label }}</a>@if (!$loop->last)<span style="color:#4A5468;">&nbsp;&nbsp;·&nbsp;&nbsp;</span>@endif
              @endforeach
            </div>
          @endif
          <div style="font-family:{!! $sans !!};font-size:11px;line-height:18px;color:#8A93A6;">
            This is the e-bill for {{ $bill->bill_number }}, sent because you shopped at {{ $shop['name'] }}.<br>
            Questions? Just reply to this email.
          </div>
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>
