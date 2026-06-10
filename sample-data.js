/* Built-in demo data. Dates are day-offsets from today, so the
   demo always shows a realistic mix of current and overdue items.
   Safe to delete this file's contents once you connect real data
   (keep the empty SAMPLE_PROJECTS array). */

const SAMPLE_PROJECTS = [
  {
    name: "Riverside Medical Office",
    files: ["RFI Log.xlsx", "Submittal Log.xlsx", "Quote Log.xlsx"],
    items: {
      rfis: [
        { id: "001", description: "Footing depth conflict at grid C-4", party: "Structural", status: "Answered", bic: "GC", sent: -42, due: -32, closed: -35 },
        { id: "002", description: "Med-gas outlet heights in exam rooms", party: "Mechanical", status: "Open", bic: "Architect", sent: -18, due: -8 },
        { id: "003", description: "Door hardware set 7 keying conflict", party: "Architectural", status: "Open", bic: "Owner", sent: -6, due: 4 },
        { id: "004", description: "Roof drain overflow routing at canopy", party: "Plumbing", status: "Answered", bic: "GC", sent: -25, due: -15, closed: -16 },
      ],
      submittals: [
        { id: "07 54 00-01", description: "TPO roofing system data + samples", party: "07 54 00", status: "Approved", bic: "GC", sent: -50, due: -29, closed: -31 },
        { id: "08 80 00-02", description: "Glazing shop drawings — curtain wall", party: "08 80 00", status: "Revise and Resubmit", bic: "Subcontractor", sent: -20, due: 1, closed: -4 },
        { id: "09 65 00-01", description: "Resilient flooring product data", party: "09 65 00", status: "Submitted", bic: "Architect", sent: -28, due: -7 },
        { id: "23 09 00-01", description: "BAS controls submittal", party: "23 09 00", status: "Submitted", bic: "Engineer", sent: -10, due: 11 },
      ],
      quotes: [
        { id: "Q-101", description: "Casework allowance buyout", party: "Premier Millwork", status: "Received", amount: 184500, sent: -30, due: -16, closed: -18 },
        { id: "Q-102", description: "Site concrete add — sidewalk reroute", party: "Valley Concrete", status: "Pending", amount: null, sent: -12, due: -2 },
        { id: "Q-103", description: "Generator upsize per owner request", party: "PowerGen Inc", status: "Pending", amount: null, sent: -4, due: 10 },
      ],
    },
  },
  {
    name: "Oak Street Apartments",
    files: ["RFI Log.xlsx", "Submittal Log.xlsx", "Quote Log.xlsx"],
    items: {
      rfis: [
        { id: "012", description: "Fire-rated shaft wall detail at elevator", party: "Architectural", status: "Open", bic: "Architect", sent: -15, due: -5 },
        { id: "013", description: "Balcony rail embed spacing", party: "Structural", status: "Open", bic: "Engineer", sent: -3, due: 7 },
        { id: "014", description: "Unit B2 kitchen island electrical", party: "Electrical", status: "Answered", bic: "GC", sent: -22, due: -12, closed: -14 },
      ],
      submittals: [
        { id: "06 41 00-03", description: "Unit cabinet shop drawings", party: "06 41 00", status: "Submitted", bic: "Architect", sent: -33, due: -12 },
        { id: "22 40 00-01", description: "Plumbing fixture cut sheets", party: "22 40 00", status: "Approved as Noted", bic: "GC", sent: -40, due: -19, closed: -22 },
        { id: "26 51 00-02", description: "Unit + corridor lighting package", party: "26 51 00", status: "Submitted", bic: "Engineer", sent: -8, due: 13 },
      ],
      quotes: [
        { id: "Q-201", description: "Appliance package — 48 units", party: "Metro Appliance", status: "Awarded", amount: 312000, sent: -45, due: -31, closed: -28 },
        { id: "Q-202", description: "Roof truss redesign delta", party: "TrussWorks", status: "Pending", amount: null, sent: -20, due: -6 },
      ],
    },
  },
  {
    name: "Hangar 7 Renovation",
    files: ["RFI Log.xlsx", "Submittal Log.xlsx", "Quote Log.xlsx"],
    items: {
      rfis: [
        { id: "007", description: "Existing slab thickness vs. new crane loads", party: "Structural", status: "Open", bic: "Engineer", sent: -9, due: 1 },
        { id: "008", description: "Hangar door control panel location", party: "Electrical", status: "Answered", bic: "GC", sent: -30, due: -20, closed: -19 },
      ],
      submittals: [
        { id: "08 34 16-01", description: "Hangar door shop drawings", party: "08 34 16", status: "Submitted", bic: "Engineer", sent: -26, due: -5 },
        { id: "09 96 00-01", description: "High-performance coating system", party: "09 96 00", status: "Approved", bic: "GC", sent: -38, due: -17, closed: -20 },
      ],
      quotes: [
        { id: "Q-301", description: "Fire suppression foam system upgrade", party: "AeroFire Systems", status: "Pending", amount: null, sent: -16, due: -1 },
        { id: "Q-302", description: "Epoxy floor coating alternate", party: "SurfacePro", status: "Received", amount: 96400, sent: -24, due: -10, closed: -11 },
      ],
    },
  },
];
