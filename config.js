/* ============================================================
   PROJECT STATUS BOARD — CONFIGURATION
   Edit this file to match your company's spreadsheet templates.
   No other code changes are needed for most customizations.
   ============================================================ */

const DASHBOARD_CONFIG = {

  /* ---- How log files are recognized by filename ----
     A file is assigned to the first category whose pattern
     matches its name (case-insensitive). Add your company's
     naming conventions here. */
  filePatterns: {
    rfis:       [/rfi/i],
    submittals: [/submittal/i, /shop\s*drawing/i],
    quotes:     [/quote/i, /\bbid\b/i, /pricing/i, /proposal/i, /buyout/i, /procure/i, /material/i],
  },

  /* Labels shown on cards and tabs */
  categoryLabels: {
    quotes: "Procurement",
    submittals: "Submittals",
    rfis: "RFIs",
  },

  /* File extensions that will be parsed */
  extensions: [".xlsx", ".xlsm", ".xls", ".csv"],

  /* Skip files/folders whose names match these */
  ignorePatterns: [/^~\$/, /archive/i, /\bold\b/i, /superseded/i, /backup/i],

  /* ---- Column recognition ----
     The parser scans the first rows of each sheet to find the
     header row, then maps columns to fields using these aliases.
     Matching is case-insensitive and ignores punctuation.
     Add the exact column headers from your company templates. */
  columnAliases: {
    id: [
      "no", "number", "item no", "log no", "rfi no", "rfi number", "rfi",
      "usg rfi", "submittal no", "submittal number", "submittal id",
      "quote no", "ref", "id", "item"
    ],
    description: [
      "description", "subject", "title", "item description",
      "material description", "scope", "scope of work", "question"
    ],
    party: [
      "vendor", "supplier", "subcontractor", "sub", "company",
      "spec section", "specification section", "specification",
      "section", "trade", "from", "to", "firm"
    ],
    status: [
      "status", "current status", "state", "disposition",
      "action", "review status", "submittal response", "approval status"
    ],
    dateSubmitted: [
      "date submitted", "submitted", "date sent", "sent",
      "issue date", "date issued", "issued", "created",
      "date requested", "request date", "release date", "date released"
    ],
    dateDue: [
      "due date", "date due", "due", "response due", "reply by",
      "required by", "need by", "date required", "required date",
      "need date", "projected arrival", "submittal due date",
      "projected delivery", "eta"
    ],
    dateClosed: [
      "date closed", "closed", "date returned", "returned",
      "date answered", "answered", "response date", "date received",
      "received date", "approval date", "date approved", "completed",
      "actual arrival", "actual delivery", "date arrived"
    ],
    ballInCourt: [
      "ball in court", "bic", "court", "responsible", "responsible party",
      "assigned to", "owner", "action by", "awaiting"
    ],
    amount: [
      "amount", "quote amount", "bid amount", "value", "price",
      "total", "cost", "contract value"
    ],
  },

  /* Status text that means an item is CLOSED (substring match,
     case-insensitive). Anything else counts as open. */
  closedStatuses: [
    "closed", "approved", "answered", "complete", "completed",
    "received", "awarded", "issued po", "no exceptions taken",
    "no exception taken", "approved as noted", "resolved",
    "void", "cancelled", "canceled", "superseded", "withdrawn",
    "not awarded", "declined", "arrived", "delivered", "on site",
    "installed"
  ],

  /* Status text that means REJECTED / needs action even though a
     response came back (kept open, flagged for attention). */
  reviseStatuses: [
    "revise and resubmit", "revise & resubmit", "r&r", "rejected",
    "revise", "resubmit"
  ],

  /* If a log has no due-date column, a due date is assumed this
     many days after the submitted date (shown as "assumed"). */
  defaultDueDays: {
    quotes: 14,
    submittals: 21,
    rfis: 10,
  },
};
