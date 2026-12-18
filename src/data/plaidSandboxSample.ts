import type { PlaidAccount, PlaidTransaction } from "../services/types";

/**
 * AMOSTRA LOCAL FICTÍCIA no formato da Plaid Sandbox (Etapa 1 da especificação).
 *
 * - As 4 contas e seus saldos seguem a tabela de exemplo do guia (contas padrão do usuário
 *   de teste da Plaid Sandbox: Checking, Saving, Credit Card e Business Credit Card).
 * - As transações são uma amostra pequena e coerente, montada para a demonstração com
 *   estabelecimentos que aparecem no Sandbox (Uber, KFC, Starbucks, United Airlines...).
 * - NÃO é a cópia das 14 contas / 48 transações do ensaio do Expert, nem dados reais.
 * - Todos os cálculos do app são feitos sobre ESTA mesma amostra.
 */

export const DATASET_META = {
  referenceDate: "2026-12-15",
  startDate: "2026-09-17", // 90 dias inclusivos até a data de referência
  institution: "Plaid Sandbox (dados de teste)",
  itemId: "item_demo_local_0001",
  currency: "USD",
};

export const ACCOUNTS: PlaidAccount[] = [
  {
    account_id: "acc_checking_0000",
    name: "Plaid Checking",
    official_name: "Plaid Gold Standard 0% Interest Checking",
    mask: "0000",
    type: "depository",
    subtype: "checking",
    balances: { current: 110, available: 100, limit: null, iso_currency_code: "USD" },
  },
  {
    account_id: "acc_saving_1111",
    name: "Plaid Saving",
    official_name: "Plaid Silver Standard 0.1% Interest Saving",
    mask: "1111",
    type: "depository",
    subtype: "savings",
    balances: { current: 210, available: 200, limit: null, iso_currency_code: "USD" },
  },
  {
    account_id: "acc_credit_3333",
    name: "Plaid Credit Card",
    official_name: "Plaid Diamond 12.5% APR Interest Credit Card",
    mask: "3333",
    type: "credit",
    subtype: "credit card",
    balances: { current: 410, available: null, limit: null, iso_currency_code: "USD" },
  },
  {
    account_id: "acc_business_9999",
    name: "Plaid Business Credit Card",
    official_name: "Plaid Platinum Small Business Credit Card",
    mask: "9999",
    type: "credit",
    subtype: "credit card",
    balances: { current: 5020, available: 4980, limit: null, iso_currency_code: "USD" },
  },
];

type Row = [
  id: string,
  account: "chk" | "sav" | "cc" | "biz",
  date: string,
  name: string,
  merchant: string | null,
  amount: number,
  primary: string,
  detailed: string,
  pending?: boolean,
];

const ACCOUNT_IDS = {
  chk: "acc_checking_0000",
  sav: "acc_saving_1111",
  cc: "acc_credit_3333",
  biz: "acc_business_9999",
} as const;

// Lembrete: positivo = saída, negativo = entrada (convenção da Plaid).
const ROWS: Row[] = [
  // ---- Plaid Checking
  ["tx_001", "chk", "2026-12-14", "Uber 063015 SF**POOL**", "Uber", 6.33, "TRANSPORTATION", "TRANSPORTATION_TAXIS_AND_RIDE_SHARES", true],
  ["tx_002", "chk", "2026-12-12", "Starbucks", "Starbucks", 4.33, "FOOD_AND_DRINK", "FOOD_AND_DRINK_COFFEE"],
  ["tx_003", "chk", "2026-12-05", "INTRST PYMNT", null, -4.22, "INCOME", "INCOME_INTEREST_EARNED"],
  ["tx_004", "chk", "2026-12-01", "United Airlines", "United Airlines", 500.0, "TRAVEL", "TRAVEL_FLIGHTS"],
  ["tx_005", "chk", "2026-11-28", "McDonald's", "McDonald's", 12.0, "FOOD_AND_DRINK", "FOOD_AND_DRINK_FAST_FOOD"],
  ["tx_006", "chk", "2026-11-20", "Uber 072515 SF**POOL**", "Uber", 5.4, "TRANSPORTATION", "TRANSPORTATION_TAXIS_AND_RIDE_SHARES"],
  ["tx_007", "chk", "2026-11-15", "ACH Electronic CreditGUSTO PAY 123456", "Gusto", -5850.0, "INCOME", "INCOME_WAGES"],
  ["tx_008", "chk", "2026-11-15", "CD DEPOSIT .INITIAL.", null, 1000.0, "TRANSFER_OUT", "TRANSFER_OUT_SAVINGS"],
  ["tx_009", "chk", "2026-11-10", "CREDIT CARD 3333 PAYMENT *//", null, 25.0, "LOAN_PAYMENTS", "LOAN_PAYMENTS_CREDIT_CARD_PAYMENT"],
  ["tx_010", "chk", "2026-10-30", "Uber 063015 SF**POOL**", "Uber", 5.4, "TRANSPORTATION", "TRANSPORTATION_TAXIS_AND_RIDE_SHARES"],
  ["tx_011", "chk", "2026-10-25", "Starbucks", "Starbucks", 4.33, "FOOD_AND_DRINK", "FOOD_AND_DRINK_COFFEE"],
  ["tx_012", "chk", "2026-10-15", "ACH Electronic CreditGUSTO PAY 123456", "Gusto", -5850.0, "INCOME", "INCOME_WAGES"],
  ["tx_013", "chk", "2026-10-12", "Touchstone Climbing", "Touchstone", 78.5, "PERSONAL_CARE", "PERSONAL_CARE_GYMS_AND_FITNESS_CENTERS"],
  ["tx_014", "chk", "2026-10-02", "Uber 072515 SF**POOL**", "Uber", 6.33, "TRANSPORTATION", "TRANSPORTATION_TAXIS_AND_RIDE_SHARES"],
  ["tx_015", "chk", "2026-09-25", "Pacific Gas & Electric", "PG&E", 89.1, "RENT_AND_UTILITIES", "RENT_AND_UTILITIES_GAS_AND_ELECTRICITY"],
  // ---- Plaid Saving
  ["tx_016", "sav", "2026-12-01", "INTRST PYMNT", null, -1.15, "INCOME", "INCOME_INTEREST_EARNED"],
  ["tx_017", "sav", "2026-10-01", "INTRST PYMNT", null, -1.1, "INCOME", "INCOME_INTEREST_EARNED"],
  // ---- Plaid Credit Card
  ["tx_018", "cc", "2026-12-13", "KFC", "KFC", 18.9, "FOOD_AND_DRINK", "FOOD_AND_DRINK_FAST_FOOD", true],
  ["tx_019", "cc", "2026-12-10", "SparkFun", "SparkFun", 89.4, "GENERAL_MERCHANDISE", "GENERAL_MERCHANDISE_ELECTRONICS"],
  ["tx_020", "cc", "2026-12-08", "McDonald's", "McDonald's", 15.6, "FOOD_AND_DRINK", "FOOD_AND_DRINK_FAST_FOOD"],
  ["tx_021", "cc", "2026-12-03", "Spotify", "Spotify", 11.99, "ENTERTAINMENT", "ENTERTAINMENT_MUSIC_AND_AUDIO"],
  ["tx_022", "cc", "2026-11-25", "Madison Bicycle Shop", "Madison Bicycle Shop", 120.0, "GENERAL_MERCHANDISE", "GENERAL_MERCHANDISE_SPORTING_GOODS"],
  ["tx_023", "cc", "2026-11-22", "AUTOMATIC PAYMENT - THANK", null, -250.0, "TRANSFER_IN", "TRANSFER_IN_ACCOUNT_TRANSFER"],
  ["tx_024", "cc", "2026-11-18", "Starbucks", "Starbucks", 5.1, "FOOD_AND_DRINK", "FOOD_AND_DRINK_COFFEE"],
  ["tx_025", "cc", "2026-11-05", "Uber 072515 SF**POOL**", "Uber", 21.75, "TRANSPORTATION", "TRANSPORTATION_TAXIS_AND_RIDE_SHARES"],
  ["tx_026", "cc", "2026-11-03", "Spotify", "Spotify", 11.99, "ENTERTAINMENT", "ENTERTAINMENT_MUSIC_AND_AUDIO"],
  ["tx_027", "cc", "2026-10-20", "KFC", "KFC", 14.2, "FOOD_AND_DRINK", "FOOD_AND_DRINK_FAST_FOOD"],
  ["tx_028", "cc", "2026-10-03", "Spotify", "Spotify", 11.99, "ENTERTAINMENT", "ENTERTAINMENT_MUSIC_AND_AUDIO"],
  // ---- Plaid Business Credit Card
  ["tx_029", "biz", "2026-12-09", "Tectra Inc", "Tectra Inc", 500.0, "GENERAL_SERVICES", "GENERAL_SERVICES_CONSULTING_AND_LEGAL"],
  ["tx_030", "biz", "2026-11-19", "United Airlines", "United Airlines", 1150.0, "TRAVEL", "TRAVEL_FLIGHTS"],
  ["tx_031", "biz", "2026-10-28", "Tectra Inc", "Tectra Inc", 500.0, "GENERAL_SERVICES", "GENERAL_SERVICES_CONSULTING_AND_LEGAL"],
  ["tx_032", "biz", "2026-10-10", "Marriott Hotels", "Marriott", 340.0, "TRAVEL", "TRAVEL_LODGING"],
  ["tx_033", "biz", "2026-09-30", "AUTOMATIC PAYMENT - THANK", null, -2078.5, "TRANSFER_IN", "TRANSFER_IN_ACCOUNT_TRANSFER"],
];

export const TRANSACTIONS: PlaidTransaction[] = ROWS.map(
  ([id, acc, date, name, merchant, amount, primary, detailed, pending]) => ({
    transaction_id: id,
    account_id: ACCOUNT_IDS[acc],
    amount,
    iso_currency_code: "USD",
    date,
    name,
    merchant_name: merchant,
    pending: Boolean(pending),
    personal_finance_category: { primary, detailed },
  }),
);
