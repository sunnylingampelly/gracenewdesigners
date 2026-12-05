<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Customer extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'created_by', 'name', 'phone', 'email', 'preferred_contact',
        'address', 'dob', 'notes', 'marketing_consent',
    ];

    protected $casts = ['dob' => 'date', 'marketing_consent' => 'boolean'];

    /**
     * Match a phone however it was typed when the customer was saved: "+919876543210",
     * "+91 98765 43210", "919876543210", "09876543210" or just "9876543210".
     * $e164 is "+<country code><number>"; $national (optional) is the number without the code.
     */
    public function scopeWherePhone($query, string $e164, ?string $national = null)
    {
        $digits   = preg_replace('/\D/', '', $e164);
        $national = $national !== null ? preg_replace('/\D/', '', $national) : null;
        $col = "REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(phone, ' ', ''), '-', ''), '+', ''), '(', ''), ')', '')";

        return $query->where(function ($q) use ($col, $digits, $national) {
            $q->whereRaw("$col = ?", [$digits]);
            if ($national) {
                $q->orWhereRaw("$col = ?", [$national])
                  ->orWhereRaw("$col = ?", ['0' . $national]);
            }
        });
    }

    public function creator()  { return $this->belongsTo(User::class, 'created_by'); }
    public function leads()    { return $this->hasMany(Lead::class); }
    public function bills()    { return $this->hasMany(SalesBill::class); }
}
