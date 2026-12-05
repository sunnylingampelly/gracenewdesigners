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

/** The customer's copy of a sales bill. */
class BillMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public SalesBill $bill) {}

    private function shop(): array
    {
        return [
            'name'    => SiteSetting::get('brand_name') ?: 'Grace New Designers',
            'phone'   => SiteSetting::get('contact_phone_display') ?: SiteSetting::get('contact_phone'),
            'email'   => SiteSetting::get('contact_email'),
            'address' => SiteSetting::get('contact_address'),
        ];
    }

    public function envelope(): Envelope
    {
        $shop = $this->shop();
        $replyTo = $shop['email'] && filter_var($shop['email'], FILTER_VALIDATE_EMAIL) ? [new Address($shop['email'], $shop['name'])] : [];

        return new Envelope(
            subject: "Your bill {$this->bill->bill_number} from {$shop['name']}",
            replyTo: $replyTo,
        );
    }

    public function content(): Content
    {
        $bill = $this->bill->loadMissing(['customer', 'lineItems.variant.product', 'payments']);

        return new Content(view: 'emails.bill', with: [
            'bill' => $bill,
            'shop' => $this->shop(),
            'customerName' => $bill->customer?->name ?? $bill->walk_in_name ?? 'Customer',
        ]);
    }
}
