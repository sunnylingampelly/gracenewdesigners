<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class HeroSlide extends Model {
    protected $fillable = [
        'image', 'image_mobile', 'badge', 'heading', 'heading_accent', 'subheading',
        'cta_label', 'cta_link', 'cta2_label', 'cta2_link', 'is_active', 'sort_order',
    ];

    protected $casts = [
        'is_active'  => 'boolean',
        'sort_order' => 'integer',
    ];

    public function scopeOrdered($query) {
        return $query->orderBy('sort_order')->orderBy('id');
    }
}
