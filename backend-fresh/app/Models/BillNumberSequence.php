<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Per-prefix, per-year running counter used by BillingService::generateBillNumber(). */
class BillNumberSequence extends Model
{
    protected $fillable = ['prefix', 'year', 'last_number'];

    protected $casts = ['year' => 'integer', 'last_number' => 'integer'];
}
