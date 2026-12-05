<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('sales_bills', function (Blueprint $table) {
            if (!Schema::hasColumn('sales_bills', 'walk_in_phone')) {
                $table->string('walk_in_phone', 20)->nullable()->after('walk_in_name');
            }
            if (!Schema::hasColumn('sales_bills', 'customer_email')) {
                $table->string('customer_email', 150)->nullable()->after('walk_in_phone');
            }
            if (!Schema::hasColumn('sales_bills', 'emailed_at')) {
                $table->timestamp('emailed_at')->nullable()->after('posted_at');
            }
        });
    }

    public function down(): void
    {
        Schema::table('sales_bills', function (Blueprint $table) {
            $table->dropColumn(['walk_in_phone', 'customer_email', 'emailed_at']);
        });
    }
};
