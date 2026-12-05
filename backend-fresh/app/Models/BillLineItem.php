<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Column names match the bill_line_items table (2024_01_01_000005_create_sales_tables). */
class BillLineItem extends Model
{
    protected $fillable = [
        'bill_id', 'variant_id', 'quantity', 'unit_price',
        'discount_percent', 'discount_amount',
        'tax_rate', 'tax_amount', 'line_total', 'is_returned',
    ];

    protected $casts = [
        'quantity'         => 'integer',
        'unit_price'       => 'decimal:2',
        'discount_percent' => 'decimal:2',
        'discount_amount'  => 'decimal:2',
        'tax_rate'         => 'decimal:2',
        'tax_amount'       => 'decimal:2',
        'line_total'       => 'decimal:2',
        'is_returned'      => 'boolean',
    ];

    public function bill()
    {
        return $this->belongsTo(SalesBill::class, 'bill_id');
    }

    public function variant()
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }
}
