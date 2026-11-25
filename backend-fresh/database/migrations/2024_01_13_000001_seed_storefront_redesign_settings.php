<?php
use Illuminate\Database\Migrations\Migration;
use App\Models\SiteSetting;

/**
 * Settings for the redesigned storefront. Every piece of copy and imagery that used to be
 * hard-coded in the public pages is now editable from Admin → Site Content.
 * Existing values are never overwritten — only missing keys are created.
 */
return new class extends Migration {
    public function up(): void {
        $settings = [
            // ── HERO ─────────────────────────────────────────────────────────
            ['key'=>'hero_image_mobile',   'value'=>null, 'type'=>'image', 'label'=>'Hero Image — Mobile (portrait, optional; falls back to the main hero image)', 'group'=>'hero'],
            ['key'=>'hero_season_label',   'value'=>'Current Season', 'type'=>'text', 'label'=>'Hero Corner Label (desktop)', 'group'=>'hero'],
            ['key'=>'hero_season_text',    'value'=>'Wedding & Occasion Wear', 'type'=>'text', 'label'=>'Hero Corner Text (desktop)', 'group'=>'hero'],

            // ── HOME ─────────────────────────────────────────────────────────
            ['key'=>'usp_items',           'value'=>'Made to Measure,Handcrafted in Hyderabad,Personal Fittings,WhatsApp Concierge', 'type'=>'text', 'label'=>'Highlights Strip under Hero (comma-separated)', 'group'=>'home'],
            ['key'=>'categories_tagline',  'value'=>'Explore', 'type'=>'text', 'label'=>'Category Section Tagline', 'group'=>'home'],
            ['key'=>'categories_title',    'value'=>'Shop by Category', 'type'=>'text', 'label'=>'Category Section Title (images come from Admin → Categories)', 'group'=>'home'],
            ['key'=>'process_steps',       'value'=>"Consultation | We understand your occasion, style preference, fabric and timeline.\nMeasurements | Precise measurements taken at our studio for a fit that is entirely yours.\nCraft | Skilled artisans handcraft each piece with selected fabrics and embellishments.\nFitting & Delivery | Trial fittings ensure the garment sits perfectly before you collect it.", 'type'=>'textarea', 'label'=>'Process Steps (one per line: Title | Description)', 'group'=>'home'],
            ['key'=>'occasions_tagline',   'value'=>'Dress for the moment', 'type'=>'text', 'label'=>'Occasions Section Tagline', 'group'=>'home'],
            ['key'=>'occasions_title',     'value'=>'Shop by Occasion', 'type'=>'text', 'label'=>'Occasions Section Title', 'group'=>'home'],
            ['key'=>'occasion_1_title',    'value'=>'Wedding & Baraat', 'type'=>'text', 'label'=>'Occasion 1 — Title', 'group'=>'home'],
            ['key'=>'occasion_1_text',     'value'=>'Sherwanis, achkans and groom ensembles for the baraat to the reception.', 'type'=>'textarea', 'label'=>'Occasion 1 — Description', 'group'=>'home'],
            ['key'=>'occasion_1_filter',   'value'=>'wedding', 'type'=>'text', 'label'=>'Occasion 1 — Product filter (wedding, formal, festive, casual or black-tie)', 'group'=>'home'],
            ['key'=>'occasion_1_image',    'value'=>null, 'type'=>'image', 'label'=>'Occasion 1 — Image', 'group'=>'home'],
            ['key'=>'occasion_2_title',    'value'=>'Formal & Corporate', 'type'=>'text', 'label'=>'Occasion 2 — Title', 'group'=>'home'],
            ['key'=>'occasion_2_text',     'value'=>'Power suits and three-piece ensembles for meetings, galas and black-tie.', 'type'=>'textarea', 'label'=>'Occasion 2 — Description', 'group'=>'home'],
            ['key'=>'occasion_2_filter',   'value'=>'formal', 'type'=>'text', 'label'=>'Occasion 2 — Product filter (wedding, formal, festive, casual or black-tie)', 'group'=>'home'],
            ['key'=>'occasion_2_image',    'value'=>null, 'type'=>'image', 'label'=>'Occasion 2 — Image', 'group'=>'home'],
            ['key'=>'occasion_3_title',    'value'=>'Festive & Sangeet', 'type'=>'text', 'label'=>'Occasion 3 — Title', 'group'=>'home'],
            ['key'=>'occasion_3_text',     'value'=>'Kurta sets and Indo-western looks for mehendi, sangeet and Diwali.', 'type'=>'textarea', 'label'=>'Occasion 3 — Description', 'group'=>'home'],
            ['key'=>'occasion_3_filter',   'value'=>'festive', 'type'=>'text', 'label'=>'Occasion 3 — Product filter (wedding, formal, festive, casual or black-tie)', 'group'=>'home'],
            ['key'=>'occasion_3_image',    'value'=>null, 'type'=>'image', 'label'=>'Occasion 3 — Image', 'group'=>'home'],
            ['key'=>'testimonials_tagline','value'=>'Kind words', 'type'=>'text', 'label'=>'Testimonials Tagline', 'group'=>'home'],
            ['key'=>'testimonials_title',  'value'=>'From our clients', 'type'=>'text', 'label'=>'Testimonials Title', 'group'=>'home'],
            ['key'=>'testimonials',        'value'=>'', 'type'=>'textarea', 'label'=>'Testimonials (one per line: Quote | Name | Occasion) — section hidden when empty', 'group'=>'home'],
            ['key'=>'cta_tagline',         'value'=>'Personal service, always', 'type'=>'text', 'label'=>'CTA Banner Tagline', 'group'=>'home'],
            ['key'=>'cta_image',           'value'=>null, 'type'=>'image', 'label'=>'CTA Banner Background Image (optional)', 'group'=>'home'],
            ['key'=>'visit_tagline',       'value'=>'Visit the studio', 'type'=>'text', 'label'=>'Visit Section Tagline', 'group'=>'home'],
            ['key'=>'visit_title',         'value'=>'Come in for a fitting', 'type'=>'text', 'label'=>'Visit Section Title', 'group'=>'home'],
            ['key'=>'visit_image',         'value'=>null, 'type'=>'image', 'label'=>'Visit Section Image (store front / studio)', 'group'=>'home'],

            // ── COLLECTIONS ───────────────────────────────────────────────────
            ['key'=>'collections_cta_tagline', 'value'=>'Need help choosing?', 'type'=>'text', 'label'=>'Collections CTA Tagline', 'group'=>'collections'],

            // ── PRODUCT PAGE ──────────────────────────────────────────────────
            ['key'=>'product_price_note',  'value'=>'Pricing depends on fabric, customisation and measurements. Every garment is made to order — message us for an exact quote.', 'type'=>'textarea', 'label'=>'Price Note', 'group'=>'product'],
            ['key'=>'product_wa_button',   'value'=>'Ask for Price on WhatsApp', 'type'=>'text', 'label'=>'WhatsApp Button Text', 'group'=>'product'],
            ['key'=>'product_wa_message',  'value'=>"Hello Grace New Designers! I'm interested in:", 'type'=>'text', 'label'=>'WhatsApp Message Opening (product name and link are added automatically)', 'group'=>'product'],
            ['key'=>'product_call_button', 'value'=>'Call the Studio', 'type'=>'text', 'label'=>'Call Button Text', 'group'=>'product'],
            ['key'=>'product_fitting_button','value'=>'Book a Fitting Consultation', 'type'=>'text', 'label'=>'Fitting Button Text', 'group'=>'product'],
            ['key'=>'product_related_title','value'=>'You may also like', 'type'=>'text', 'label'=>'Related Products Title', 'group'=>'product'],

            // ── CONTACT / SOCIAL ──────────────────────────────────────────────
            ['key'=>'social_instagram',    'value'=>'', 'type'=>'text', 'label'=>'Instagram URL', 'group'=>'contact'],
            ['key'=>'social_facebook',     'value'=>'', 'type'=>'text', 'label'=>'Facebook URL', 'group'=>'contact'],
            ['key'=>'social_youtube',      'value'=>'', 'type'=>'text', 'label'=>'YouTube URL', 'group'=>'contact'],
        ];

        foreach ($settings as $s) {
            $existing = SiteSetting::where('key', $s['key'])->first();
            if ($existing) {
                // Keep the admin's value; only fill in the metadata the admin UI needs.
                $existing->update(['type' => $s['type'], 'label' => $s['label'], 'group' => $s['group']]);
            } else {
                SiteSetting::create($s);
            }
        }
    }

    public function down(): void {
        // Settings are content — don't drop on rollback
    }
};
