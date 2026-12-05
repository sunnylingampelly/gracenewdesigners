<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('sales_bills', function (Blueprint $table) {
            if (!Schema::hasColumn('sales_bills', 'voided_at')) {
                $table->timestamp('voided_at')->nullable()->after('emailed_at');
                $table->foreignId('voided_by')->nullable()->after('voided_at')->constrained('users')->nullOnDelete();
                $table->string('void_reason', 255)->nullable()->after('voided_by');
            }
        });
    }

    public function down(): void
    {
        Schema::table('sales_bills', function (Blueprint $table) {
            $table->dropConstrainedForeignId('voided_by');
            $table->dropColumn(['voided_at', 'void_reason']);
        });
    }
};
