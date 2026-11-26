<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SiteSetting;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class SiteSettingController extends Controller {
    public function publicIndex() {
        // Returns flat {key: value} map for use on public pages
        return response()->json(
            SiteSetting::all()->keyBy('key')->map(fn($s) => $s->value)
        );
    }

    public function index() {
        // Returns array of full setting objects so admin UI knows type/label/group
        return response()->json(['data' => SiteSetting::orderBy('group')->orderBy('id')->get()]);
    }

    public function update(Request $request) {
        // Support nested format: settings[key]=value (from FormData)
        $isNested = $request->has('settings');
        $settings  = $isNested ? $request->input('settings', []) : $request->except('_method');
        $fileMap   = $isNested ? ($request->file('settings', [])) : $request->allFiles();

        $settings = (array) $settings;
        $fileMap  = (array) $fileMap;

        // Reject failed or non-image uploads with a clear message instead of silently dropping them.
        foreach ($fileMap as $key => $file) {
            if (! $file->isValid()) {
                return response()->json([
                    'message' => "Image upload failed: " . $file->getErrorMessage()
                        . ' (server limit ' . ini_get('upload_max_filesize') . ')',
                ], 422);
            }
            if (! str_starts_with((string) $file->getMimeType(), 'image/')) {
                return response()->json(['message' => 'Please upload an image file (JPG, PNG or WebP).'], 422);
            }
        }

        // input() never includes uploaded files, so walk the keys of BOTH text values and files —
        // otherwise a newly chosen image is skipped and the field "vanishes" after saving.
        $known = SiteSetting::pluck('key')->all();
        $keys  = array_intersect(array_unique(array_merge(array_keys($settings), array_keys($fileMap))), $known);

        foreach ($keys as $key) {
            $value = $settings[$key] ?? null;
            $file  = $fileMap[$key] ?? null;
            if ($file) {
                $existing = SiteSetting::where('key', $key)->value('value');
                if ($existing) Storage::disk('public')->delete($existing);
                SiteSetting::set($key, $file->store('site', 'public'));
            } elseif ($value === '' || is_null($value)) {
                SiteSetting::set($key, null);
            } elseif (is_string($value)) {
                SiteSetting::set($key, $value);
            }
        }

        return response()->json(['data' => SiteSetting::orderBy('group')->orderBy('id')->get()]);
    }
}
