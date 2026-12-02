<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\HeroSlide;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class HeroSlideController extends Controller {
    public const MAX_SLIDES = 10;

    /** Links may be site paths (/collections), full URLs, tel:, mailto: or wa.me — never javascript:. */
    private const LINK_RULE = ['nullable', 'string', 'max:500', 'regex:/^(\/|#|https?:\/\/|tel:|mailto:)/i'];

    public function publicIndex() {
        return response()->json(HeroSlide::where('is_active', true)->ordered()->get());
    }

    public function index() {
        return response()->json(['data' => HeroSlide::ordered()->get()]);
    }

    public function store(Request $request) {
        if (HeroSlide::count() >= self::MAX_SLIDES) {
            return response()->json(['message' => 'You can add up to ' . self::MAX_SLIDES . ' slides. Delete one first.'], 422);
        }
        $data = $this->validated($request, true);
        $data['image'] = $request->file('image')->store('hero', 'public');
        if ($request->hasFile('image_mobile')) {
            $data['image_mobile'] = $request->file('image_mobile')->store('hero', 'public');
        }
        $data['sort_order'] = (int) HeroSlide::max('sort_order') + 1;
        $data['is_active']  = $request->boolean('is_active', true);

        return response()->json(['data' => HeroSlide::create($data)], 201);
    }

    public function update(Request $request, HeroSlide $heroSlide) {
        $data = $this->validated($request, false);

        if ($request->hasFile('image')) {
            Storage::disk('public')->delete($heroSlide->image);
            $data['image'] = $request->file('image')->store('hero', 'public');
        }
        if ($request->hasFile('image_mobile')) {
            if ($heroSlide->image_mobile) Storage::disk('public')->delete($heroSlide->image_mobile);
            $data['image_mobile'] = $request->file('image_mobile')->store('hero', 'public');
        } elseif ($request->boolean('remove_image_mobile') && $heroSlide->image_mobile) {
            Storage::disk('public')->delete($heroSlide->image_mobile);
            $data['image_mobile'] = null;
        }
        if ($request->has('is_active')) $data['is_active'] = $request->boolean('is_active');

        $heroSlide->update($data);
        return response()->json(['data' => $heroSlide->fresh()]);
    }

    public function destroy(HeroSlide $heroSlide) {
        Storage::disk('public')->delete(array_filter([$heroSlide->image, $heroSlide->image_mobile]));
        $heroSlide->delete();
        return response()->json(['message' => 'Slide deleted']);
    }

    public function reorder(Request $request) {
        $ids = $request->validate(['ids' => 'required|array', 'ids.*' => 'integer|exists:hero_slides,id'])['ids'];
        DB::transaction(function () use ($ids) {
            foreach (array_values($ids) as $i => $id) {
                HeroSlide::whereKey($id)->update(['sort_order' => $i + 1]);
            }
        });
        return response()->json(['data' => HeroSlide::ordered()->get()]);
    }

    private function validated(Request $request, bool $creating): array {
        $data = $request->validate([
            'image'          => [$creating ? 'required' : 'nullable', 'image', 'max:10240'],
            'image_mobile'   => ['nullable', 'image', 'max:10240'],
            'badge'          => ['nullable', 'string', 'max:120'],
            'heading'        => ['nullable', 'string', 'max:120'],
            'heading_accent' => ['nullable', 'string', 'max:120'],
            'subheading'     => ['nullable', 'string', 'max:400'],
            'cta_label'      => ['nullable', 'string', 'max:60'],
            'cta_link'       => self::LINK_RULE,
            'cta2_label'     => ['nullable', 'string', 'max:60'],
            'cta2_link'      => self::LINK_RULE,
        ], [
            'image.required'   => 'Please choose a photo for this slide.',
            'image.image'      => 'Please upload an image file (JPG, PNG or WebP).',
            'image.max'        => 'The photo is larger than 10 MB.',
            'cta_link.regex'   => 'Button link must start with / (a page on this site), https://, tel: or mailto:.',
            'cta2_link.regex'  => 'Second button link must start with / (a page on this site), https://, tel: or mailto:.',
        ]);
        unset($data['image'], $data['image_mobile']);
        return $data;
    }
}
