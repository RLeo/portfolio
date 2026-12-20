-- CreateEnum
CREATE TYPE "InstrumentType" AS ENUM ('STOCK', 'ETF');

-- CreateEnum
CREATE TYPE "TransactionSide" AS ENUM ('BUY', 'SELL');

-- CreateEnum
CREATE TYPE "PurchaseKind" AS ENUM ('PURCHASE', 'SAVINGS_PLAN', 'REINVESTMENT', 'SAVEBACK');

-- CreateTable
CREATE TABLE "instruments" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "type" "InstrumentType" NOT NULL,
    "symbol" TEXT,
    "isin" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "instruments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transactions" (
    "id" UUID NOT NULL,
    "instrument_id" UUID NOT NULL,
    "side" "TransactionSide" NOT NULL,
    "purchase_kind" "PurchaseKind",
    "trade_date" DATE NOT NULL,
    "quantity" DECIMAL(18,6) NOT NULL,
    "price_per_unit" DECIMAL(18,6) NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "fees" DECIMAL(18,6) NOT NULL DEFAULT 0,
    "venue" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "transactions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "instruments_owner_id_isin_key" ON "instruments"("owner_id", "isin");

-- CreateIndex
CREATE INDEX "transactions_instrument_id_trade_date_idx" ON "transactions"("instrument_id", "trade_date");

-- AddForeignKey
ALTER TABLE "instruments" ADD CONSTRAINT "instruments_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_instrument_id_fkey" FOREIGN KEY ("instrument_id") REFERENCES "instruments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
