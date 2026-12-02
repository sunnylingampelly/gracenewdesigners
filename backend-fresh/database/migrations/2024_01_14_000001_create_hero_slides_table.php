<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use App\Models\SiteSetting;

/**
 * Homepage hero carousel: each slide has its own photo, copy and call-to-action links.
 * When no active slides exist the storefront falls back to the single hero_* settings.
 */
return new class extends Migration {
    public function up(): void {
        Schema::create('hero_slides', function (Blueprint $table) {
            $table->id();
            $table->string('image');
            $table->string('image_mobile')->nullable();
            $table->string('badge')->nullable();
            $table->string('heading')->nullable();
            $table->string('heading_accent')->nullable();
            $table->text('subheading')->nullable();
            $table->string('cta_label')->nullable();
            $table->string('cta_link', 500)->nullable();
            $table->string('cta2_label')->nullable();
            $table->string('cta2_link', 500)->nullable();
            $table->boolean('is_active')->default(true);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });

        if (! SiteSetting::where('key', 'hero_slide_interval')->exists()) {
            SiteSetting::create([
                'key'   => 'hero_slide_interval',
                'value' => '6',
                'type'  => 'text',
                'label' => 'Hero Slider — seconds per slide (used when 2 or more slides are active)',
                'group' => 'hero',
            ]);
        }
    }

    public function down(): void {
        Schema::dropIfExists('hero_slides');
        SiteSetting::where('key', 'hero_slide_interval')->delete();
    }
};
