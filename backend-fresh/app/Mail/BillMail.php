<?php
namespace App\Mail;

use App\Models\SalesBill;
use App\Models\SiteSetting;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Str;

/** The customer's copy of a sales bill (resources/views/emails/bill.blade.php + bill_text). */
class BillMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public SalesBill $bill) {}

    /** Shop details from Site Content, with absolute URLs so they work inside an email. */
    private function shop(): array
    {
        $site   = rtrim((string) config('app.url'), '/');
        $get    = fn ($k) => trim((string) SiteSetting::get($k));
        $digits = fn ($v) => preg_replace('/\D/', '', (string) $v);

        $logo = $get('brand_logo');
        $logo = $logo === '' ? "$site/logo.png" : (Str::startsWith($logo, ['http://', 'https://']) ? $logo : "$site/storage/" . ltrim($logo, '/'));

        $wa     = $digits($get('contact_whatsapp')) ?: $digits($get('contact_phone'));
        $phone  = $get('contact_phone');
        $social = array_filter([
            'Instagram' => $get('social_instagram'),
            'Facebook'  => $get('social_facebook'),
            'YouTube'   => $get('social_youtube'),
        ], fn ($u) => Str::startsWith($u, ['http://', 'https://']));

        return [
            'name'     => $get('brand_name') ?: 'Grace New Designers',
            'tagline'  => $get('brand_tagline'),
            'logo'     => $logo,
            'site'     => $site,
            'phone'    => $get('contact_phone_display') ?: $phone,
            'tel'      => $phone ? 'tel:+' . $digits($phone) : null,
            'email'    => filter_var($get('contact_email'), FILTER_VALIDATE_EMAIL) ? $get('contact_email') : null,
            'address'  => $get('contact_address'),
            'hours'    => $get('store_hours'),
            'map'      => Str::startsWith($get('store_map_url'), ['http://', 'https://']) ? $get('store_map_url') : null,
            'whatsapp' => $wa ? "https://wa.me/$wa?text=" . rawurlencode("Hello! I have a question about my bill {$this->bill->bill_number}.") : null,
            'social'   => $social,
        ];
    }

    public function envelope(): Envelope
    {
        $shop = $this->shop();

        return new Envelope(
            subject: "Your bill {$this->bill->bill_number} · {$shop['name']}",
            replyTo: $shop['email'] ? [new Address($shop['email'], $shop['name'])] : [],
        );
    }

    public function content(): Content
    {
        $bill = $this->bill->loadMissing(['customer', 'lineItems.variant.product', 'payments']);

        $gross    = $bill->lineItems->sum(fn ($li) => (float) $li->unit_price * $li->quantity);
        $itemDisc = (float) $bill->lineItems->sum('discount_amount');
        $billDisc = (float) $bill->discount_amount;
        $due      = max(0, (float) $bill->total_amount - (float) $bill->amount_paid);
        $name     = trim((string) ($bill->customer?->name ?? $bill->walk_in_name ?? ''));

        return new Content(
            view: 'emails.bill',
            text: 'emails.bill_text',
            with: [
                'bill'      => $bill,
                'shop'      => $this->shop(),
                'firstName' => $name !== '' ? explode(' ', $name)[0] : null,
                'gross'     => $gross,
                'itemDisc'  => $itemDisc,
                'billDisc'  => $billDisc,
                'saved'     => $itemDisc + $billDisc,
                'due'       => $due,
                // [label, text colour, background]
                'status'    => $due <= 0 ? ['Paid in full', '#2E7D4F', '#E8F3EC']
                             : ((float) $bill->amount_paid > 0 ? ['Part paid', '#9A6A12', '#FBF1DC'] : ['Payment due', '#B3261E', '#FBE9E7']),
                'money'     => fn ($n) => '₹' . number_format((float) $n, 2),
                'modes'     => ['cash' => 'Cash', 'card' => 'Card', 'upi' => 'UPI', 'cheque' => 'Cheque', 'bank_transfer' => 'Bank transfer', 'other' => 'Other'],
            ],
        );
    }
}
