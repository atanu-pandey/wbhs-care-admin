/* WBHS Care v216-B — Live 3-Step Approved Rate Estimator + Scrutiny-Style Claim Assistant */
(function () {
  'use strict';

  const DB_URL = 'https://hvlrclvfqyvsksurnnur.supabase.co';
  const DB_KEY = 'sb_publishable_jqm-5umQuCeex6qe_kF-vg_p3wvmISh';

  const SLABS = {
    '150k':  { empLabel: 'Basic Pay: ₹1,50,000 & above',      penLabel: 'Pension: ₹75,000 & above',      pvt: 'Private / Suite (₹4,500/day)', govt: 'Single Large Cabin', tmc: 'Private Bed',      wardRate: 4500 },
    '69k':   { empLabel: 'Basic Pay: ₹69,390 to ₹1,49,999',   penLabel: 'Pension: ₹34,695 to ₹74,999',   pvt: 'Private Ward (₹4,500/day)',    govt: 'Single Cabin',       tmc: 'Private Bed',      wardRate: 4500 },
    '46k':   { empLabel: 'Basic Pay: ₹46,260 to ₹69,389',     penLabel: 'Pension: ₹23,130 to ₹34,694',   pvt: 'Semi-Private (₹3,000/day)',    govt: 'Paying / 2-Bed',     tmc: 'Semi-Private Bed', wardRate: 3000 },
    'below': { empLabel: 'Basic Pay: Below ₹46,260',          penLabel: 'Pension: Below ₹23,130',        pvt: 'General Ward (₹1,500/day)',    govt: 'General Bed',        tmc: 'General Bed',      wardRate: 1500 }
  };

  
  const INAD_ITEMS = [
    { id: 'i1', n: 'Registration / Admission / File Charges', t: 'Hospital Can\'t Bill' },
    { id: 'i2', n: 'Attendant Food / Extra Bed / Guest Meals', t: 'Non-Admissible (Patient Pays)' },
    { id: 'i3', n: 'Adult / Baby Diapers & Underpads (Chux)', t: 'Non-Admissible (Patient Pays)' },
    { id: 'i4', n: 'Toiletries Kit (Soap, Brush, Paste, Tissue, Wipes)', t: 'Non-Admissible (Patient Pays)' },
    { id: 'i5', n: 'Hand Sanitizer / Mouthwash / Cotton Buds', t: 'Non-Admissible (Patient Pays)' },
    { id: 'i6', n: 'Sterile / Examination Gloves (Routine)', t: 'Hospital Can\'t Bill' },
    { id: 'i7', n: 'RMO / Duty Doctor Routine Charges', t: 'Hospital Can\'t Bill' },
    { id: 'i8', n: 'Diet / Mineral Water / Health Drinks', t: 'Non-Admissible (Patient Pays)' },
    { id: 'i9', n: 'PPE / Infection Control Surcharge (Staff)', t: 'Hospital Can\'t Bill' },
    { id: 'i10', n: 'ECG Leads / Electrodes / Spo2 Probe', t: 'Hospital Can\'t Bill' },
    { id: 'i11', n: 'Bedpan / Urinal / Kidney Tray / Mug', t: 'Non-Admissible (Patient Pays)' },
    { id: 'i12', n: 'Medical Record / Billing / Xerox Charges', t: 'Hospital Can\'t Bill' },
    { id: 'i13', n: 'Telephone / TV / Newspaper / Wi-Fi Charges', t: 'Non-Admissible (Patient Pays)' },
    { id: 'i14', n: 'Mortuary Sheet / Shroud / Ambulance Waiting', t: 'Non-Admissible (Patient Pays)' },
    { id: 'i15', n: 'Cosmetic / Hair / Shaving / Razor Charges', t: 'Non-Admissible (Patient Pays)' },
    { id: 'i16', n: 'Routine Housekeeping / Linen / Gown Charges', t: 'Hospital Can\'t Bill' },
    { id: 'i17', n: 'Biomedical Waste Management Fee', t: 'Hospital Can\'t Bill' },
    { id: 'i18', n: 'Special Bed / Alpha / Air Mattress Rent', t: 'Non-Admissible (Patient Pays)' }
  ];
  const inadAmounts = {};

  // No hardcoded hospital/rate fallbacks: live directory data only (fail closed with clear message).

  const ALIASES = [
    { re: /c[\s-]*sec|cesar|cesser|ceserian|caesar|lscs|delivery\s*op|sc[\s-]*del/i, terms: ['caesarean', 'lscs', 'delivery'], label: 'Caesarean Section (LSCS)' },
    { re: /gb\s*stone|gall|pittatholi|chole/i, terms: ['cholecystectomy', 'gall'], label: 'Laparoscopic Cholecystectomy (GB Stone)' },
    { re: /chhani|cataract|motia|lens|iol|eye\s*op/i, terms: ['cataract', 'phaco'], label: 'Cataract Surgery (Phaco)' },
    { re: /stent|ptca|angioplast|bypass|cabg|heart\s*block/i, terms: ['angioplasty', 'stent', 'coronary', 'angiography'], label: 'Coronary Angiography / PTCA' },
    { re: /angio/i, terms: ['angiography', 'coronary'], label: 'Coronary Angiography' },
    { re: /knee|hantu|tkr|joint\s*rep/i, terms: ['knee', 'tkr', 'replacement'], label: 'Total Knee Replacement (TKR)' },
    { re: /appendix|appendic/i, terms: ['appendic', 'appendectomy'], label: 'Appendicectomy' },
    { re: /piles|arsha|haemorrhoid|hemorrhoid|bawasir/i, terms: ['haemorrhoid', 'hemorrhoid', 'piles'], label: 'Haemorrhoidectomy (Piles)' },
    { re: /dialysis|kidney\s*wash|hd\b/i, terms: ['dialysis', 'haemodialysis'], label: 'Haemodialysis' },
    { re: /sugar|diabet|hba1c|glucose/i, terms: ['hba1c', 'glucose', 'sugar'], label: 'HbA1c / Blood Sugar' },
    { re: /usg|ultrasound|sonograph/i, terms: ['usg', 'ultrasound', 'abdomen'], label: 'USG Whole Abdomen' },
    { re: /echo|2d\s*echo/i, terms: ['echo', 'doppler'], label: '2D Echo / Doppler' },
    { re: /mri/i, terms: ['mri'], label: 'MRI Scan' },
    { re: /ct\s*scan|\bct\b/i, terms: ['ct scan', 'ct '], label: 'CT Scan' },
    { re: /bypass|cabg|open\s*heart/i, terms: ['cabg', 'coronary artery bypass', 'bypass'], label: 'CABG / Bypass Surgery' },
    { re: /angio|ptca|stent|blockage/i, terms: ['angioplasty', 'ptca', 'stent', 'angiography'], label: 'Angioplasty / Angiography' },
    { re: /pacemaker/i, terms: ['pacemaker'], label: 'Pacemaker Implantation' },
    { re: /hip|thr\b/i, terms: ['hip replacement', 'total hip'], label: 'Total Hip Replacement' },
    { re: /knee|tkr\b/i, terms: ['knee replacement', 'total knee'], label: 'Total Knee Replacement' },
    { re: /gall\s*bladder|gall\s*stone|chole/i, terms: ['cholecystectomy', 'gall bladder'], label: 'Cholecystectomy (Gall Bladder)' },
    { re: /kidney\s*stone|renal\s*stone|ureter|pcnl|ursl/i, terms: ['pcnl', 'ursl', 'lithotripsy', 'calculus', 'stone'], label: 'Kidney Stone (PCNL / URSL)' },
    { re: /hernia/i, terms: ['hernia', 'hernioplasty'], label: 'Hernia Repair' },
    { re: /hydrocele/i, terms: ['hydrocele'], label: 'Hydrocele Surgery' },
    { re: /cataract|phaco|iol\b|eye\s*lens/i, terms: ['cataract', 'phaco', 'iol'], label: 'Cataract / Phaco' },
    { re: /retina|vitrect|laser\s*eye/i, terms: ['retina', 'vitrectomy'], label: 'Retinal Surgery' },
    { re: /tooth|dental|root\s*canal|rct\b|extraction/i, terms: ['dental', 'root canal', 'extraction', 'tooth'], label: 'Dental / Root Canal' },
    { re: /tonsil|adenoid|sinus|ent\b|ear\s*drum|tympan/i, terms: ['tonsil', 'adenoid', 'sinus', 'tympanoplasty', 'septoplasty'], label: 'ENT Surgery (Tonsil / Sinus)' },
    { re: /cancer|chemo|tumor|tumour|biopsy|onco/i, terms: ['chemotherapy', 'chemo', 'biopsy', 'carcinoma', 'malignan'], label: 'Cancer / Chemotherapy / Biopsy' },
    { re: /thyroid|tsh|t3|t4/i, terms: ['thyroid', 'tsh'], label: 'Thyroid Profile (TSH)' },
    { re: /cbc|blood\s*test|haemogram|hemogram|hb\b/i, terms: ['cbc', 'haemogram', 'hemogram', 'complete blood'], label: 'CBC / Complete Blood Count' },
    { re: /lipid|cholesterol/i, terms: ['lipid', 'cholesterol'], label: 'Lipid Profile' },
    { re: /liver|lft\b|jaundice/i, terms: ['lft', 'liver function', 'bilirubin'], label: 'LFT (Liver Function Test)' },
    { re: /kft|rft|creatin|urea/i, terms: ['creatinine', 'urea', 'kft', 'renal function'], label: 'KFT / Renal Function' },
    { re: /x[\s-]?ray|xray/i, terms: ['x-ray', 'xray', 'radiograph'], label: 'X-Ray' },
    { re: /endoscop|colonoscop/i, terms: ['endoscopy', 'colonoscopy'], label: 'Endoscopy / Colonoscopy' },
    { re: /ecg|ekg|tmt/i, terms: ['ecg', 'tmt', 'electrocardiogram'], label: 'ECG / TMT' },
    { re: /spine|slip\s*disc|laminect|disc/i, terms: ['spine', 'laminectomy', 'discectomy', 'disc'], label: 'Spine / Disc Surgery' },
    { re: /brain|craniot|stroke|head\s*inj/i, terms: ['craniotomy', 'brain', 'intracranial'], label: 'Brain / Neurosurgery' },
    { re: /normal\s*delivery|pregnancy|matern/i, terms: ['normal delivery', 'delivery', 'pregnancy'], label: 'Normal Delivery' },
    { re: /icu|ccu|hdu|ventilator|ward|bed\s*charge/i, terms: ['icu', 'ccu', 'hdu', 'ventilator', 'ward', 'room'], label: 'ICU / Ward Charges' }
  ];

  const FALLBACK_RULES = {
    billing: {
      title: 'Billing Mode & Hospital Bill Comparison',
      badge: '70-F(MED)WB',
      html: '<p>Turn <strong>Billing Mode ON</strong> only when you have a hospital bill or estimate in hand and want to compare actual charges against the WBHS Approved Rate cap.</p><p>Keep it <strong>OFF</strong> if you just want to quickly check approved rates for surgeries, tests, or implants.</p>'
    },
    package: {
      title: 'Package Mode vs Non-Package Mode',
      badge: '70-F(MED)WB',
      html: '<p><strong>Package Mode:</strong> Covers pre-operative workup, OT charges, surgeon & anaesthetist fees, routine drugs, ward stay, and follow-up within the package period. Room rent and IPD doctor visits are <em>not</em> billed separately inside a package.</p><p><strong>Non-Package Mode:</strong> Used for conservative / medical admissions or procedures without a fixed package. Fixed ward rent cap (₹1,500–₹4,500/day) and <strong>IPD Doctor\'s Visit (₹350/visit, max 2/day)</strong> apply separately.</p>'
    },
    doctorVisit: {
      title: "IPD Doctor's Visit Rule",
      badge: '70-F(MED)WB',
      html: '<p>Fixed rate across all tiers for inpatient (IPD) bedside doctor visits in <strong>Non-Package</strong> admissions: <strong>₹350 per visit</strong>, admissible up to a maximum of <strong>2 visits per day</strong> (₹700/day cap).</p><p>In <strong>Package Mode</strong>, doctor visits are already bundled inside the package rate.</p>'
    },
    tests: {
      title: 'Diagnostic Tests & Lab Admissibility',
      badge: '70-F(MED)WB',
      html: '<p>Diagnostic tests and investigations are admissible at WBHS Approved Rates (Tier-I 100%, Tier-II 90%, Tier-III 80%, Class-II 80% of tier) when supported by a doctor\'s prescription/advice and original paid receipts.</p>'
    },
    opd: {
      title: 'OPD Consultation & Pre/Post-Hospitalization (30+30d)',
      badge: '76-F(MED)WB',
      html: '<p><strong>OPD (24 Enlisted Diseases):</strong> Specialist consultation is capped at ₹350 and Super-Specialist/Psychiatry at ₹700. Only the 24 notified OPD diseases qualify for outpatient medicine/test reimbursement.</p><p><strong>Pre & Post-Hospitalization:</strong> Directly related consultation, tests, and medicines within <strong>30 days before admission</strong> and <strong>30 days after discharge</strong> are admissible.</p>'
    },
    inadmissible: {
      title: 'Inadmissible / Non-Payable Items',
      badge: '5006-F(MED)',
      html: '<p>Non-medical comfort/toiletries items (diapers, gloves beyond norm, registration/admission fees, attendant food, tissue boxes, sanitizers, etc.) are <strong>not reimbursable</strong> under WBHS. Click <strong>+ List</strong> to compute them accurately from the live calculator.</p>'
    },
    allRules: {
      title: 'WBHS Approved Rates — Key Rules Summary',
      badge: '70-F · 76-F · 81-F',
      html: `
        <div class="wv216-rule-box"><strong>Live Database Coverage:</strong> <strong>1,109</strong> hospitals (Empanelled Pvt &amp; Govt/Aided) and <strong>2,399</strong> approved WBHS rates (1,447 Procedures, 766 Tests &amp; Scans, 186 Implants).</div>
        <div class="wv216-rule-box"><strong>1. Cashless IPD Limit (81-F(MED)WB):</strong> Up to <strong>₹5,00,000</strong> per hospitalisation at empanelled private hospitals inside West Bengal.</div>
        <div class="wv216-rule-box"><strong>2. Multiple Procedure Rule (Auto-Applied):</strong> When 2 or more surgeries are done in the same sitting, our estimator automatically sorts highest → lowest and applies: <strong>100%</strong> for the highest-rate surgery, <strong>50%</strong> for the 2nd surgery, and <strong>25%</strong> for the 3rd and later surgeries.</div>
        <div class="wv216-rule-box"><strong>3. Fixed Ward Rent (All Tiers, 70-F(MED)WB):</strong> General <strong>₹1,500/day</strong> · Semi-Private <strong>₹3,000/day</strong> · Private <strong>₹4,500/day</strong> · ICU/CCU/HDU <strong>₹5,400/day</strong>.</div>
        <div class="wv216-rule-box"><strong>4. Fixed Consultation & IPD Visits:</strong> Specialist/Eye <strong>₹350</strong> · Super-Specialist/Psychiatry <strong>₹700</strong> · <strong>IPD Doctor's Visit ₹350/visit (max 2/day)</strong>.</div>
        <div class="wv216-rule-box"><strong>5. Tier & Class Multipliers:</strong> Tier-I (X) <strong>100%</strong> · Tier-II (Y) <strong>90%</strong> · Tier-III (Z) <strong>80%</strong> · Class-II multiplies by <strong>0.80</strong>.</div>
        <div class="wv216-rule-box"><strong>6. Pre / Post-Hospitalization (76-F(MED)WB):</strong> Related bills within <strong>30 days before</strong> admission and <strong>30 days after</strong> discharge qualify. 24 enlisted OPD diseases are eligible outside IPD.</div>
      `
    }
  };

  // Scrutiny-style Claim Assistant items (matching the user's uploaded video!)
  const CLAIM_ITEMS = {
    ipd: {
      beneficiary: [
        { id: 'b_ipd_1', q: 'WBHS Health Card copy (Employee & Patient) ready?', mand: true, act: 'Keep clear copies of both the employee/pensioner card and the patient card ready before submission.', dl: { label: 'Download Form A', href: '/wbhs-forms/' } },
        { id: 'b_ipd_2', q: 'Signed Discharge Summary with admission & discharge dates attached?', mand: true, act: 'Collect the final signed Discharge Summary from the hospital showing exact admission/discharge dates and diagnosis.' },
        { id: 'b_ipd_3', q: 'Final itemized hospital bill with breakup of package, room & tests?', mand: true, act: 'Ask hospital billing desk for a detailed itemized bill (consolidated lump-sum bills cause deduction or return).' },
        { id: 'b_ipd_4', q: 'Original paid money receipts matching every billed amount?', mand: true, act: 'Attach all original paid receipts signed/stamped by the hospital; duplicate copies need a hospital seal.' },
        { id: 'b_ipd_5', q: 'Implant / stent sticker, pouch & original invoice included?', mand: false, cond: 'If implant used', act: 'Collect the original barcode sticker, manufacturer invoice, and sterile pouch label for any stent/IOL/implant.' },
        { id: 'b_ipd_6', q: 'Emergency / non-empanelled justification or prior permission attached?', mand: false, cond: 'If applicable', act: 'Obtain an emergency admission certificate from the treating doctor or prior permission from WBHS Authority.', dl: { label: 'Download Annexure-IV', href: '/wbhs-forms/' } },
        { id: 'b_ipd_7', q: 'ECS / Bank mandate details & signed claim form ready?', mand: true, act: 'Complete the WBHS IPD claim form and verify bank account / IFSC via ECS mandate form.', dl: { label: 'Open Forms Hub', href: '/wbhs-forms/' } }
      ],
      employee: [
        { id: 'e_ipd_1', q: 'Claimant name matches WBHS card / relevant beneficiary record?', mand: true, act: 'Verify employee/pensioner name spelling against WBHS portal records before accepting the claim.' },
        { id: 'e_ipd_2', q: 'Patient name appears in WBHS beneficiary list?', mand: true, act: 'Patient must appear in WBHS beneficiary list. Verify enrolment / family addition (Form A) before passing.', dl: { label: 'Download Form A', href: '/wbhs-forms/' } },
        { id: 'e_ipd_3', q: 'Relationship between Patient and Employee/Pensioner verified?', mand: false, cond: 'When patient ≠ employee', act: 'If patient and employee names differ, verify relationship and beneficiary dependency eligibility.' },
        { id: 'e_ipd_4', q: 'WBHS card / beneficiary identification copy attached?', mand: true, act: 'Return or mark deficiency requesting a self-attested WBHS card copy for both claimant and patient.' },
        { id: 'e_ipd_5', q: 'Hospital empanelment status & tier multiplier (I / II / III) verified?', mand: true, act: 'Check active empanelment & class/tier in Find Hospital before calculating approved rates.', dl: { label: 'Find Hospital', action: 'hospitals' } },
        { id: 'e_ipd_6', q: 'Discharge summary, OT notes & itemized bill tally with approved rates?', mand: true, act: 'Match billed procedures against WBHS Approved Rates and apply 100% / 50% / 25% rule for multiple surgeries.' },
        { id: 'e_ipd_7', q: 'Inadmissible items (5006-F) deducted from final passed amount?', mand: true, act: 'Deduct non-payable toiletries/comfort/registration charges using the Inadmissible Bill Calculator.', dl: { label: 'Check Inadmissible', action: 'inad' } },
        { id: 'e_ipd_8', q: 'Signed claim form, Annexure-I / prescription check & bank ECS verified?', mand: true, act: 'Request Annexure-I or Doctor\'s clarification certificate if signature or identity is missing.', dl: { label: 'Download Annexure-I', href: '/wbhs-forms/' } }
      ]
    },
    opd: {
      beneficiary: [
        { id: 'b_opd_1', q: 'Disease is among the 24 enlisted WBHS OPD diseases?', mand: true, act: 'Confirm diagnosis is one of the 24 notified OPD diseases under 76-F(MED)WB (other OPD visits are not reimbursable).' },
        { id: 'b_opd_2', q: 'Original doctor prescription with date, name, signature & reg. no.?', mand: true, act: 'Ensure patient name, date, doctor name, signature, speciality & registration number are clearly printed.' },
        { id: 'b_opd_3', q: 'Original medicine bills & diagnostic test reports attached?', mand: true, act: 'Attach batch-numbered pharmacy cash memos and signed lab/radiology reports matching the prescription.' },
        { id: 'b_opd_4', q: 'Consultation fee within WBHS cap (₹350 Specialist / ₹700 Super-Spec)?', mand: true, act: 'Note that excess consultation fee above the WBHS cap will be borne by the beneficiary.' }
      ],
      employee: [
        { id: 'e_opd_1', q: 'Patient name clearly written on Prescription?', mand: true, act: 'Request Annexure-I or Doctor\'s clarification certificate confirming patient identity.', dl: { label: 'Download Annexure-I', href: '/wbhs-forms/' } },
        { id: 'e_opd_2', q: 'Doctor\'s signature, speciality & registration details present?', mand: true, act: 'Note the exact deficiency below and request corrected document / clarification from the treating doctor.' },
        { id: 'e_opd_3', q: 'Diagnosis matches one of the 24 enlisted OPD diseases?', mand: true, act: 'Verify OPD disease eligibility under 76-F(MED)WB before admitting medicine/test bills.' },
        { id: 'e_opd_4', q: 'Medical advice for investigation / diagnostic test attached?', mand: false, cond: 'If tests are claimed', act: 'Disallow unprescribed diagnostic tests or request written advice from the treating doctor.' },
        { id: 'e_opd_5', q: 'Claim submitted within prescribed time limit (else delay memo)?', mand: true, act: 'Require signed delay condonation application and HOO/DDO forwarding.', dl: { label: 'Search DDO / HOO', action: 'hooddo' } }
      ]
    },
    cashless: {
      beneficiary: [
        { id: 'b_cl_1', q: 'Hospital empanelled for Cashless IPD (up to ₹5,00,000 limit)?', mand: true, act: 'Verify cashless availability in Find Hospital before admission under 81-F(MED)WB.', dl: { label: 'Find Hospital', action: 'hospitals' } },
        { id: 'b_cl_2', q: 'Pre-authorization approval copy received from hospital WBHS desk?', mand: true, act: 'Collect the WBHS portal cashless pre-authorization reference and approved amount.' },
        { id: 'b_cl_3', q: 'Original paid receipts for any balance / OOP paid over cashless cap?', mand: true, act: 'Keep itemized receipts for every rupee paid directly to reimburse eligible balance later.' }
      ],
      employee: [
        { id: 'e_cl_1', q: 'Total cashless sanctioned amount within ₹5,00,000 cap (81-F)?', mand: true, act: 'Verify cashless approval does not exceed ₹5,00,000 per hospitalisation.' },
        { id: 'e_cl_2', q: 'No duplicate claiming of items already settled under cashless?', mand: true, act: 'Cross-check settled cashless portal breakup against every line of the balance reimbursement bill.' },
        { id: 'e_cl_3', q: 'Inadmissible / patient-opted room upgrade excess separated?', mand: true, act: 'Deduct voluntary higher-bed differential and non-payable 5006-F items.' }
      ]
    },
    prepost: {
      beneficiary: [
        { id: 'b_pp_1', q: 'All bills fall within 30 days before admission or 30 days after discharge?', mand: true, act: 'Only bills within the 30+30 day window around the IPD stay qualify for pre/post reimbursement.' },
        { id: 'b_pp_2', q: 'Treatment is directly linked to the main IPD diagnosis?', mand: true, act: 'Attach discharge summary link and treating doctor\'s follow-up prescription.' },
        { id: 'b_pp_3', q: 'Original cash memos, reports & doctor advice attached?', mand: true, act: 'Keep signed lab reports and pharmacy batch-numbered receipts together.' }
      ],
      employee: [
        { id: 'e_pp_1', q: 'Bill dates strictly within 30 days pre-admission / 30 days post-discharge?', mand: true, act: 'Exclude any bills dated outside the 30+30 day window under 76-F(MED)WB.' },
        { id: 'e_pp_2', q: 'Linked IPD hospitalisation reference & discharge summary verified?', mand: true, act: 'Tag the pre/post claim with the corresponding IPD discharge summary and diagnosis.' },
        { id: 'e_pp_3', q: 'Medicines & tests match doctor\'s written follow-up advice?', mand: true, act: 'Check each billed medicine/test against the discharge or follow-up prescription.' }
      ]
    },
    govt: {
      beneficiary: [
        { id: 'b_gv_1', q: 'Govt hospital admission ticket & discharge certificate attached?', mand: true, act: 'Collect the official Govt hospital admission slip and signed discharge certificate.' },
        { id: 'b_gv_2', q: 'Non-supply certificate / doctor advice for outside medicines & tests?', mand: true, act: 'Ask the treating Govt doctor to stamp/sign the prescription advising outside purchase or tests.' },
        { id: 'b_gv_3', q: 'Original pharmacy / lab paid receipts with batch numbers?', mand: true, act: 'Attach all original paid cash memos and signed lab/radiology reports.' },
        { id: 'b_gv_4', q: 'Signed Govt Hospital Claim Form & ECS bank mandate ready?', mand: true, act: 'Download the Govt Hospital claim form and attach ECS mandate details.', dl: { label: 'Open Forms Hub', href: '/wbhs-forms/' } }
      ],
      employee: [
        { id: 'e_gv_1', q: 'Govt hospital entitlement bed class verified (General/Cabin)?', mand: true, act: 'Check pay/pension slab against Govt Hospital bed entitlement before passing cabin differential.' },
        { id: 'e_gv_2', q: 'Outside purchase / lab test prescription duly countersigned?', mand: true, act: 'Verify treating Govt doctor\'s signature & hospital seal on outside purchase advice.' },
        { id: 'e_gv_3', q: 'All bills within WBHS Approved Rates & free of 5006-F items?', mand: true, act: 'Deduct inadmissible non-medical items and verify approved rate caps.', dl: { label: 'Check Inadmissible', action: 'inad' } }
      ]
    },
    nonemp: {
      beneficiary: [
        { id: 'b_ne_1', q: 'Signed Emergency Admission Certificate from treating doctor?', mand: true, act: 'Mandatory for non-empanelled claims — get written justification explaining why emergency admission was unavoidable.', dl: { label: 'Download Annexure-IV', href: '/wbhs-forms/' } },
        { id: 'b_ne_2', q: 'Intimation / permission letter submitted to WBHS Authority / HOO?', mand: true, act: 'Submit written emergency intimation to your HOO/DDO and WBHS Cell as required.', dl: { label: 'Search DDO / HOO', action: 'hooddo' } },
        { id: 'b_ne_3', q: 'Final itemized bill, original paid receipts & discharge summary?', mand: true, act: 'Reimbursement is strictly capped at WBHS Tier-III Approved Rates (no cashless available).' }
      ],
      employee: [
        { id: 'e_ne_1', q: 'Emergency condition strictly verified (Annexure-IV / 6586-F)?', mand: true, act: 'Request Annexure-IV emergency justification before recommending reimbursement.', dl: { label: 'Download Annexure-IV', href: '/wbhs-forms/' } },
        { id: 'e_ne_2', q: 'Reimbursement strictly capped at WBHS Tier-III Approved Rates?', mand: true, act: 'Disallow any billed amount exceeding official Tier-III approved caps.' },
        { id: 'e_ne_3', q: 'Delay condonation attached if submitted past deadline?', mand: false, cond: 'If late submission', act: 'Collect signed delay condonation application forwarded by HOO/DDO.', dl: { label: 'Search DDO / HOO', action: 'hooddo' } }
      ]
    }
  };

  // State
  const state = {
    step: 1,
    btype: 'emp',
    slab: '46k',
    hmode: 'empanelled',
    hospQuery: '',
    selectedHosp: null,
    hospitals: [],
    hospitalsLoaded: false,
    rates: [],
    ratesLoaded: false,
    rulesCache: {},
    cat: 'all',
    spec: 'all',
    rateQuery: '',
    basket: [], // array of rate objects
    billingOn: false,
    bmode: 'package',
    stayDays: 3,
    docVisits: 2,
    actPkg: 0,
    actImp: 0,
    actTest: 0,
    actMeds: 0,
    actOpd: 0,
    actInad: 0,
    labPct: 1,
    opdPct: 1,
    // Claim Assistant
    cmode: 'beneficiary',
    ccat: 'ipd',
    csAnswers: {}, // id -> 'Y' | 'N'
    csRemarks: {}  // id -> string
  };

  // Helpers
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN');

  function toast(msg) {
    const el = $('wbhsV216Toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('wv216-hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.add('wv216-hidden'), 2600);
  }

  function levenshtein(a, b) {
    a = String(a || '').toLowerCase(); b = String(b || '').toLowerCase();
    const m = a.length, n = b.length;
    if (!m) return n; if (!n) return m;
    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
    }
    return dp[m][n];
  }

  function normalizeHosp(h, idx) {
    const cls = String(h.hco_class || '').toLowerCase();
    const nm = String(h.name_en || h.name || '').toLowerCase();
    const tier = String(h.city_classification || 'Tier-I');
    let hmode = 'empanelled';
    if (h.hmode === 'govt' || /\b(govt|government|state[- ]?aided|state[- ]?general|medical college|sskm|s\.s\.k\.m|ipgme|aiims|cnci|rg\s*kar|nrs\s*medical|phc|bphc|chc|rh|rural hospital|sub[- ]?divisional|sdh|ssh|sgh|bgh|mch|primary health|block primary|district hospital|super\s*speciality hospital|municipal|esic|railway hospital)\b/i.test(cls + ' ' + nm)) hmode = 'govt';
    else if (h.hmode === 'non' || /non[- ]?emp/i.test(cls)) hmode = 'non';
    let mult = 1.0;
    if (typeof h.mult === 'number') mult = h.mult;
    else {
      if (/tier[- ]?iii|\bz\b/i.test(tier)) mult = 0.80;
      else if (/tier[- ]?ii|\by\b/i.test(tier)) mult = 0.90;
      if (/class[- ]?ii|\b2\b/i.test(cls)) mult = Math.round(mult * 0.80 * 100) / 100;
    }
    return {
      __uid: 'H_' + (idx != null ? idx : Math.random().toString(36).slice(2, 8)),
      hco_code: String(h.hco_code || '').trim(),
      name_en: String(h.name_en || h.name || 'Hospital').trim(),
      district_location: String(h.district_location || h.district || 'West Bengal').trim(),
      city_classification: tier,
      hco_class: String(h.hco_class || (hmode === 'govt' ? 'Govt' : 'Class-I')),
      hmode,
      mult,
      cashless_facility: String(h.cashless_facility || '')
    };
  }

  function normalizeRate(r) {
    if (typeof r.t1 === 'number') return r;
    const it = String(r.item_type || '').toLowerCase();
    const type = (it.includes('implant') || r.__source_table === 'implant_rates') ? 'Implant'
      : (it.includes('invest') || it.includes('diag') || it.includes('test') || it.includes('lab') || it.includes('path') || it.includes('radio') || it.includes('img')) ? 'Investigation'
      : 'Procedure';
    const t1 = Number(r.tier_i_inr ?? r.rate_inr ?? r.rate_amount_inr ?? 0) || 0;
    const isImp = type === 'Implant';
    const t2 = isImp ? t1 : (Number(r.tier_ii_inr ?? Math.round(t1 * 0.9)) || Math.round(t1 * 0.9));
    const t3 = isImp ? t1 : (Number(r.tier_iii_inr ?? Math.round(t1 * 0.8)) || Math.round(t1 * 0.8));
    const out = {
      k: String(r.procedure_code || r.k || ''),
      n: String(r.procedure_name || r.item_name || r.n || 'Approved Item'),
      type, t1, t2, t3
    };
    if (isImp) {
      out.rate_type = String(r.rate_type || (t1 > 0 ? 'fixed' : 'unlisted'));
      out.gst_extra = Boolean(r.gst_extra);
      out.rate_display = String(r.rate_display || (t1 > 0 ? fmt(t1) : 'Unlisted'));
      out.sub_section_name = String(r.sub_section_name || '');
    }
    return out;
  }

  function getApplicableRate(item, hosp) {
    const h = hosp || state.selectedHosp;
    if (item.type === 'Implant') return item.t1;
    const m = h ? (h.mult || 1.0) : 1.0;
    if (Math.abs(m - 1.0) < 0.005) return item.t1;
    if (Math.abs(m - 0.9) < 0.005) return item.t2 || Math.round(item.t1 * 0.9);
    if (Math.abs(m - 0.8) < 0.005) return item.t3 || Math.round(item.t1 * 0.8);
    return Math.round(item.t1 * m);
  }

  async function dbGet(profile, path, range) {
    const headers = { apikey: DB_KEY, Authorization: 'Bearer ' + DB_KEY, 'Accept-Profile': profile };
    if (range) headers.Range = range;
    const res = await fetch(`${DB_URL}/rest/v1/${path}`, { headers });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  }

  async function loadLiveData() {
    // 1. Hospitals
    try {
      if (Array.isArray(window.__hospitalRowsCache) && window.__hospitalRowsCache.length > 10) {
        state.hospitals = window.__hospitalRowsCache.map(normalizeHosp);
      } else {
        const all = [];
        for (let off = 0; off < 3000; off += 1000) {
          const rows = await dbGet('core', 'hospitals?select=hco_code,name_en,hco_class,city_classification,district_location,cashless_facility&record_status=eq.published&order=name_en.asc', `${off}-${off + 999}`);
          if (Array.isArray(rows)) all.push(...rows);
          if (!Array.isArray(rows) || rows.length < 1000) break;
        }
        state.hospitals = all.length ? all.map(normalizeHosp) : [];
        state.hospitalsError = !all.length;
      }
      state.hospitalsLoaded = true;
    } catch (e) {
      state.hospitals = [];
      state.hospitalsError = true;
      toast('Unable to load live hospital list. Please retry.');
    }
    // Start cleanly unselected until the user searches and clicks a hospital.

    // 2. Rates
    try {
      if (Array.isArray(window.WBHS_LIVE_RATES) && window.WBHS_LIVE_RATES.length > 10) {
        state.rates = window.WBHS_LIVE_RATES.map(normalizeRate);
      } else {
        const all = [];
        for (let off = 0; off < 5000; off += 1000) {
          const rows = await dbGet('rates', 'procedure_rates?select=procedure_code,procedure_name,item_type,tier_i_inr,tier_ii_inr,tier_iii_inr&verification_status=eq.verified&order=procedure_code.asc', `${off}-${off + 999}`);
          if (Array.isArray(rows)) all.push(...rows);
          if (!Array.isArray(rows) || rows.length < 1000) break;
        }
        if (window.WBHS_ENABLE_IMPLANT_TABLE !== false) {
          try {
            for (let off = 0; off < 1000; off += 100) {
              const imps = await dbGet('rates', 'implant_rates?select=procedure_code,procedure_name,section_code,sub_section_code,sub_section_name,item_type,rate_inr,rate_type,gst_extra,rate_display,source_page,verification_status&verification_status=eq.verified&order=procedure_code.asc', `${off}-${off + 99}`);
              if (Array.isArray(imps)) all.push(...imps.map((x) => ({ ...x, item_type: 'Implant', __source_table: 'implant_rates' })));
              if (!Array.isArray(imps) || imps.length < 100) break;
            }
          } catch (_) {}
        }
        state.rates = all.length ? all.map(normalizeRate) : [];
        state.ratesError = !all.length;
      }
      state.ratesLoaded = true;
    } catch (e) {
      state.rates = [];
      state.ratesError = true;
      toast('Unable to load approved rate schedule. Please retry.');
    }

    // 3. Live Rules (best-effort)
    try {
      const rules = await dbGet('public', 'rate_estimator_rules?select=rule_key,title_en,order_badge_en,body_html_en&is_published=eq.true&order=sort_order.asc');
      if (Array.isArray(rules)) {
        rules.forEach((r) => {
          if (r.rule_key) state.rulesCache[r.rule_key] = { title: r.title_en, badge: r.order_badge_en, html: r.body_html_en };
        });
      }
    } catch (_) {}

    if (window.__wbhsPendingPreselectHosp) {
      const _p = window.__wbhsPendingPreselectHosp;
      window.__wbhsPendingPreselectHosp = null;
      const _pc = String(_p.hco_code || '').trim().toLowerCase();
      const _cc = String((state.selectedHosp && state.selectedHosp.hco_code) || '').trim().toLowerCase();
      if (!_pc || _pc !== _cc) selectHospitalFromExternal(_p);
    }
    const badge = $('wv216CountBadge');
    if (badge) badge.textContent = `${state.hospitals.length.toLocaleString('en-IN')} hospitals · ${state.rates.length.toLocaleString('en-IN')} approved rates`;
    renderAll();
  }

  // Modal
  function openModal(title, badge, html) {
    const m = $('wbhsV216Modal');
    if (!m) return;
    $('wv216ModalTitle').textContent = title + (badge ? ` (${badge})` : '');
    $('wv216ModalBody').innerHTML = html;
    m.classList.remove('wv216-hidden');
  }
  function closeModal() { $('wbhsV216Modal')?.classList.add('wv216-hidden'); }

  function openRule(key) {
    const realKeyMap = {
      billing: 'billing',
      tests: 'diagnostics',
      diagnostics: 'diagnostics',
      opd: 'opd',
      inadmissible: 'inadmissible'
    };
    const rk = realKeyMap[key];
    if (rk) {
      const realBtn = document.querySelector(`.wbhs-rule-info-btn[data-rule-key="${rk}"]`);
      if (realBtn) { realBtn.click(); return; }
    }
    const r = state.rulesCache[key] || FALLBACK_RULES[key] || FALLBACK_RULES.allRules;
    openModal(r.title, r.badge, r.html);
  }

  // Build DOM Skeleton
  function mountUI() {
    const host = $('ratesPage');
    if (!host || $('wbhsV216Root')) return;

    const root = document.createElement('div');
    root.id = 'wbhsV216Root';
    root.innerHTML = `
      <div class="wv216-hero">
        <div class="wv216-hero-left">
          <div class="wv216-hero-ico"><i class="fa-solid fa-calculator"></i></div>
          <div style="min-width:0">
            <h2 class="wv216-hero-title">Approved Rate Estimator</h2>
            <p class="wv216-hero-sub">Check bed entitlement, hospital benefits &amp; official WBHS approved rates in 3 easy steps.</p>
          </div>
        </div>
        <div class="wv216-hero-actions wv216-no-print">
          <span id="wv216CountBadge" style="display:none"></span>
          <button type="button" class="wv216-info-i-btn" id="wv216AllRulesBtn" title="All WBHS Rules &amp; Limits" aria-label="All WBHS Rules &amp; Limits"><i class="fa-solid fa-info"></i></button>
        </div>
      </div>

      <nav class="wv216-stepper wv216-no-print" aria-label="Estimator Steps">
        <button type="button" class="wv216-step-btn active" data-step="1"><span class="wv216-step-num">1</span><span class="wv216-step-label">Pay &amp; Hospital</span></button>
        <button type="button" class="wv216-step-btn" data-step="2"><span class="wv216-step-num">2</span><span class="wv216-step-label">Approved Rates</span></button>
        <button type="button" class="wv216-step-btn" data-step="3"><span class="wv216-step-num">3</span><span class="wv216-step-label">Summary</span></button>
      </nav>

      <!-- STEP 1 -->
      <section id="wv216Step1" class="wv216-grid-s1">
        <div class="wv216-col">
          <div class="wv216-card">
            <div class="wv216-card-head">
              <div><div class="wv216-step-eyebrow wv216-no-print">Step 1 of 3</div><h3 class="wv216-card-title">1. Pay / Pension Slab (Bed Entitlement)</h3></div>
              <div class="wv216-seg">
                <button type="button" data-btype="emp" class="active">Employee</button>
                <button type="button" data-btype="pen">Pensioner</button>
              </div>
            </div>
            <select id="wv216SlabSel" class="wv216-select"></select>
            <div class="wv216-ent-grid">
              <div><div class="wv216-ent-lbl">Pvt Empanelled</div><div class="wv216-ent-val" id="wv216EntPvt"></div></div>
              <div><div class="wv216-ent-lbl">Govt Hospital</div><div class="wv216-ent-val" id="wv216EntGovt"></div></div>
              <div><div class="wv216-ent-lbl">TMC / CNCI</div><div class="wv216-ent-val" id="wv216EntTmc"></div></div>
            </div>
          </div>

          <div class="wv216-card">
            <div class="wv216-card-head">
              <div><div class="wv216-step-eyebrow wv216-no-print">Step 2 of 3</div><h3 class="wv216-card-title">2. Choose Hospital</h3></div>
              <span class="wv216-badge-soft">Empanelled Pvt First</span>
            </div>
            <div class="wv216-seg wv216-seg-3">
              <button type="button" data-hmode="empanelled" class="active">Empanelled Pvt</button>
              <button type="button" data-hmode="govt">Govt / Aided</button>
              <button type="button" data-hmode="non">Non-Empanelled</button>
            </div>
            <div class="wv216-search-wrap">
              <i class="fa-solid fa-magnifying-glass wv216-search-ico"></i>
              <input type="text" id="wv216HospSearch" class="wv216-input" autocomplete="off" placeholder="Type hospital name or district (e.g. Desun, Mission, SSKM)…" />
              <button type="button" id="wv216ClearHosp" class="wv216-clear-btn wv216-hidden">Clear</button>
            </div>
            <div id="wv216HospDym" class="wv216-dym wv216-hidden"></div>
            <div id="wv216HospSwitch" class="wv216-hidden"></div>
            <div id="wv216HospList" class="wv216-hosp-list wv216-hidden"></div>
            <div id="wv216SelHosp" class="wv216-selected-hosp"></div>
          </div>
        </div>

        <aside class="wv216-col wv216-sticky">
          <div class="wv216-card">
            <div class="wv216-card-head" style="border-bottom:1px solid #f1f5f9;padding-bottom:10px">
              <div style="min-width:0">
                <div id="wv216BenHosp" style="font-size:15px;font-weight:800;color:#0f172a"></div>
                <div id="wv216BenMeta" style="font-size:11.5px;font-weight:700;color:#6d28d9;margin-top:2px"></div>
              </div>
              <span id="wv216BenMult" class="wv216-mult-pill" style="background:#6d28d9;color:#fff"></span>
            </div>
            <div class="wv216-ben-ok">
              <div class="wv216-ben-head-ok">✓ What You Get</div>
              <ul id="wv216GotList" class="wv216-ben-list"></ul>
            </div>
            <div class="wv216-ben-no">
              <div class="wv216-ben-head-no">✕ Not Covered / Limits</div>
              <ul id="wv216NotList" class="wv216-ben-list"></ul>
            </div>
            <button type="button" class="wv216-btn-primary" id="wv216ToStep2">Next: Search Approved Rates <i class="fa-solid fa-arrow-right"></i></button>
          </div>
        </aside>
      </section>

      <!-- STEP 2 -->
      <section id="wv216Step2" class="wv216-hidden" style="display:flex;flex-direction:column;gap:14px">
        <div class="wv216-ctx-bar">
          <span id="wv216CtxText"></span>
          <button type="button" class="wv216-change-btn wv216-no-print" data-step="1">Change</button>
        </div>

        <div class="wv216-grid-s2">
          <div class="wv216-col">
            <div class="wv216-card">
              <div class="wv216-card-head">
                <div>
                  <h3 class="wv216-card-title">Smart Approved Rate Finder</h3>
                  <p class="wv216-card-sub">Type naturally — e.g. <strong style="color:#6d28d9">"c-section"</strong>, <strong style="color:#6d28d9">"gb stone"</strong>, <strong style="color:#6d28d9">"chhani"</strong>, <strong style="color:#6d28d9">"stent"</strong> or <strong style="color:#6d28d9">"knee"</strong>.</p>
                </div>
                <span class="wv216-badge-soft" style="background:#ecfdf5;border-color:#a7f3d0;color:#065f46">Ward Auto-Applied</span>
              </div>

              <div class="wv216-filter-search-row">
                <select id="wv216SpecSel" class="wv216-spec-sel" aria-label="Filter by Specialty or Type">
                  <option value="all">All Specialties</option>
                </select>
                <div class="wv216-search-wrap">
                  <i class="fa-solid fa-magnifying-glass wv216-search-ico"></i>
                  <input type="text" id="wv216RateSearch" class="wv216-input" autocomplete="off" placeholder="Search surgery, test or implant (e.g. c-section, MRI, stent)…" />
                  <button type="button" id="wv216ClearRate" class="wv216-clear-btn wv216-hidden">Clear</button>
                </div>
              </div>

              <div id="wv216RateDym" class="wv216-dym wv216-hidden"></div>

              <div class="wv216-rate-box">
                <div class="wv216-rate-thead">
                  <div>Item / Code</div>
                  <div style="text-align:right">Tier-I Base</div>
                  <div style="text-align:right;color:#5b21b6">Applicable</div>
                  <div style="text-align:right">Add</div>
                </div>
                <div id="wv216RateList" class="wv216-rate-list"></div>
              </div>

              <div id="wv216BasketChips" class="wv216-chips wv216-hidden"></div>
            </div>

            <!-- Billing Mode Toggle -->
            <div class="wv216-card">
              <div class="wv216-card-head">
                <div>
                  <div style="display:flex;align-items:center;gap:6px">
                    <h3 class="wv216-card-title">Billing Mode &amp; Hospital Bill</h3>
                    <button type="button" class="wv216-i" data-rule="billing" aria-label="Billing Mode info">i</button>
                  </div>
                  <p class="wv216-card-sub">Turn on to compare Package / Non-Package, OPD (30+30d) &amp; actual bill vs WBHS cap.</p>
                </div>
                <label class="wv216-switch" aria-label="Toggle Billing Mode">
                  <input type="checkbox" id="wv216BillToggle" />
                  <span class="wv216-slider"></span>
                </label>
              </div>

              <div id="wv216BillWrap" class="wv216-hidden" style="display:flex;flex-direction:column;gap:12px;border-top:1px solid #f1f5f9;padding-top:12px">
                <div class="wv216-card-head">
                  <div style="display:flex;align-items:center;gap:6px">
                    <span style="font-size:12px;font-weight:800;color:#334155">Treatment Mode:</span>
                    <button type="button" class="wv216-i" data-rule="package" aria-label="Package vs Non-Package info">i</button>
                  </div>
                  <div class="wv216-seg">
                    <button type="button" data-bmode="package" class="active">Package Mode</button>
                    <button type="button" data-bmode="nonpkg">Non-Package</button>
                  </div>
                </div>

                <div id="wv216NonPkgBox" class="wv216-nonpkg-box wv216-hidden">
                  <div>
                    <div class="wv216-bill-lbl">Stay Days</div>
                    <input type="number" min="0" id="wv216StayDays" class="wv216-bill-inp" value="3" />
                  </div>
                  <div style="display:flex;flex-direction:column;justify-content:center">
                    <div class="wv216-ent-lbl" style="color:#64748b">Ward Rent Cap</div>
                    <div id="wv216WardCap" style="font-size:14px;font-weight:800;color:#2e1065;margin-top:2px">₹0</div>
                  </div>
                  <div style="display:flex;flex-direction:column;justify-content:center">
                    <div class="wv216-bill-lbl">IPD Doctor's Visit <button type="button" class="wv216-i" data-rule="doctorVisit" aria-label="Doctor visit rule">i</button></div>
                    <div style="display:flex;align-items:center;gap:6px">
                      <select id="wv216DocVisits" class="wv216-bill-inp" style="min-height:32px;padding:3px 6px;width:auto">
                        <option value="0">0/day</option>
                        <option value="1">1/day</option>
                        <option value="2" selected>2/day (max)</option>
                      </select>
                      <span id="wv216DocCap" style="font-size:13px;font-weight:800;color:#2e1065">₹0</span>
                    </div>
                  </div>
                </div>

                <div class="wv216-bill-grid">
                  <div>
                    <div class="wv216-bill-lbl">Actual Package Bill (₹)</div>
                    <input type="number" min="0" id="wv216ActPkg" class="wv216-bill-inp" value="0" />
                  </div>
                  <div>
                    <div class="wv216-bill-lbl">Actual Implants Bill (₹)</div>
                    <input type="number" min="0" id="wv216ActImp" class="wv216-bill-inp" value="0" />
                  </div>
                  <div>
                    <div class="wv216-bill-lbl" style="justify-content:space-between">
                      <span style="display:inline-flex;align-items:center;gap:4px">Inadmissible (₹) <button type="button" class="wv216-i" data-rule="inadmissible" aria-label="Inadmissible rule">i</button></span>
                      <button type="button" id="wv216InadBtn" style="border:0;background:transparent;color:#6d28d9;font-size:10.5px;font-weight:800;cursor:pointer;padding:0">+ List</button>
                    </div>
                    <input type="number" min="0" id="wv216ActInad" class="wv216-bill-inp" value="0" />
                  </div>
                  <div>
                    <div class="wv216-bill-lbl">Meds / Consumables (₹)</div>
                    <input type="number" min="0" id="wv216ActMeds" class="wv216-bill-inp" value="0" />
                  </div>
                  <div>
                    <div class="wv216-bill-lbl">OPD (30+30d) <button type="button" class="wv216-i" data-rule="opd" aria-label="OPD rule">i</button></div>
                    <input type="number" min="0" id="wv216ActOpd" class="wv216-bill-inp" value="0" />
                    <select id="wv216OpdSrc" class="wv216-bill-sel wv216-hidden" aria-label="OPD Source">
                      <option value="1">Empanelled / Govt Hospital OPD (100%)</option>
                      <option value="0">Private Chamber / Polyclinic (0%)</option>
                    </select>
                  </div>
                  <div>
                    <div class="wv216-bill-lbl">Tests (₹) <button type="button" class="wv216-i" data-rule="tests" aria-label="Tests rule">i</button></div>
                    <input type="number" min="0" id="wv216ActTest" class="wv216-bill-inp" value="0" />
                    <select id="wv216LabType" class="wv216-bill-sel wv216-hidden" aria-label="Diagnostic Lab Type">
                      <option value="1">Empanelled / Govt / JV Lab (100%)</option>
                      <option value="0.8">Emergency Non-Emp (80%)</option>
                      <option value="0">Non-Emp / Private Lab (0%)</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="wv216-mob-step2-cta wv216-no-print"><button type="button" class="wv216-btn-primary" style="width:100%" onclick="window.__wbhsV216GoStep&&window.__wbhsV216GoStep(3)">View Full Summary <i class="fa-solid fa-arrow-right"></i></button></div>
          <aside class="wv216-col wv216-sticky">
            <div class="wv216-card">
              <h3 class="wv216-card-title">Quick Estimate</h3>
              <div class="wv216-kv"><span style="color:#64748b">Approved Rate Cap</span><span class="wv216-kv-val" id="wv216LiveCap" style="color:#4c1d95">₹0</span></div>
              <div id="wv216MultiNote" class="wv216-notice-amber wv216-hidden"></div>
              <div class="wv216-kv"><span style="color:#64748b">WBHS Covers</span><span class="wv216-kv-val" id="wv216LiveAdm" style="color:#047857">₹0</span></div>
              <div class="wv216-kv" style="border-top:1px solid #f1f5f9;padding-top:10px"><span style="font-weight:800">Patient Pay</span><span class="wv216-kv-val" id="wv216LiveOop" style="font-size:18px;color:#0f172a">₹0</span></div>
              <div id="wv216QuickChart" class="wv216-chart-box"></div>
              <button type="button" class="wv216-btn-primary" id="wv216ToStep3">View Full Summary <i class="fa-solid fa-arrow-right"></i></button>
              <button type="button" class="wv216-btn-ghost" data-step="1">← Back to Hospital</button>
            </div>
          </aside>
        </div>
      </section>

      <!-- STEP 3 -->
      <section id="wv216Step3" class="wv216-hidden">
        <div class="wv216-card wv216-sum-wrap">
          <div class="wv216-card-head" style="border-bottom:1px solid #f1f5f9;padding-bottom:12px">
            <div>
              <div class="wv216-no-print" style="font-size:10.5px;font-weight:800;text-transform:uppercase;color:#6d28d9;letter-spacing:.05em">Step 3 of 3</div>
              <h2 class="wv216-hero-title" style="font-size:21px;margin-top:2px">Estimated Summary</h2>
              <p class="wv216-card-sub" id="wv216SumMeta"></p>
            </div>
            <div class="wv216-sum-ico-row wv216-no-print">
              <button type="button" class="wv216-ico-act primary" id="wv216PrintBtn" title="Print Summary" aria-label="Print Summary"><i class="fa-solid fa-print"></i></button>
              <button type="button" class="wv216-ico-act" id="wv216ShareBtn" title="Share Summary" aria-label="Share Summary"><i class="fa-solid fa-share-nodes"></i></button>
              <button type="button" class="wv216-ico-act" id="wv216ResetBtn" title="Reset Estimator" aria-label="Reset Estimator"><i class="fa-solid fa-rotate-left"></i></button>
            </div>
          </div>

          <div class="wv216-kpi-row wv216-kpi-4">
            <div class="wv216-kpi"><div class="wv216-kpi-lbl">Applicable WBHS Rate <span id="wv216SumMult" style="color:#6d28d9;font-weight:800"></span></div><div class="wv216-kpi-val" id="wv216SumTotal">₹0</div></div>
            <div class="wv216-kpi ok"><div class="wv216-kpi-lbl">Cashless Covered</div><div class="wv216-kpi-val" id="wv216SumAdm">₹0</div></div>
            <div class="wv216-kpi reimb"><div class="wv216-kpi-lbl">Reimbursement Eligible</div><div class="wv216-kpi-val" id="wv216SumReimb">₹0</div></div>
            <div class="wv216-kpi bad"><div class="wv216-kpi-lbl">Patient Pay (Excess + Inad.)</div><div class="wv216-kpi-val" id="wv216SumOop">₹0</div></div>
          </div>

          <div id="wv216SumBreakdown" class="wv216-breakdown"></div>



          <div class="wv216-cta-box wv216-no-print">
            <div>
              <div style="font-size:13.5px;font-weight:800;color:#2e1065">Ready to check claim documents?</div>
              <div style="font-size:12px;color:#5b21b6">Switch between <strong>Beneficiary Mode</strong> &amp; <strong>Employee / Clerk Mode</strong>.</div>
            </div>
            <button type="button" class="wv216-btn-primary" id="wv216OpenClaimBtn" style="width:auto;padding:0 18px;min-height:40px;font-size:12.5px">Open Claim Assistant <i class="fa-solid fa-arrow-right"></i></button>
          </div>

          <div class="wv216-print-disclaimer"><strong>Disclaimer:</strong> This summary is for <strong>illustration purposes only</strong>, based on the data entered by the user and applicable <strong>70-F(MED)WB</strong> approved rates. It is <strong>not</strong> a final bill, sanction order, or claim approval. Always verify against current official WBHS Government Orders and hospital bills.</div>
          <button type="button" class="wv216-btn-ghost wv216-no-print" style="width:auto;align-self:flex-start" data-step="2">← Back to Approved Rates</button>
        </div>
      </section>
    `;
    host.appendChild(root);

    // Keep real #inadQuickModal & #wbhsRuleInfoModal inside #wbhs-care-tools-root so all scoped styles apply cleanly.

    // Duplicate Claim Assistant Drawer removed (v216Z) — uses standalone /wbhs-claim-assistant/

    // Modal & Toast
    if (!$('wbhsV216Modal')) {
      const m = document.createElement('div');
      m.id = 'wbhsV216Modal';
      m.className = 'wv216-hidden';
      m.innerHTML = `
        <div class="wv216-modal-card" role="dialog">
          <div class="wv216-modal-head">
            <h3 class="wv216-modal-title" id="wv216ModalTitle"></h3>
            <button type="button" class="wv216-close-btn" id="wv216CloseModal">×</button>
          </div>
          <div class="wv216-modal-body" id="wv216ModalBody"></div>
        </div>
      `;
      m.addEventListener('click', (e) => { if (e.target === m) closeModal(); });
      document.body.appendChild(m);
    }
    if (!$('wbhsV216Toast')) {
      const t = document.createElement('div');
      t.id = 'wbhsV216Toast';
      t.className = 'wv216-hidden';
      document.body.appendChild(t);
    }

    bindEvents();
    syncFabVisibility();
  }

  function syncFabVisibility() {
    const fab = $('wbhsV216Fab');
    const page = $('ratesPage');
    if (!fab || !page) return;
    const isRates = page.classList.contains('active') || getComputedStyle(page).display !== 'none';
    fab.classList.toggle('wv216-hidden', !isRates);
  }

  function bindEvents() {
    const root = $('wbhsV216Root');
    root.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-step]');
      if (btn && root.contains(btn)) {
        const target = Number(btn.dataset.step);
        if (target >= 1 && target <= 3) { e.preventDefault(); goStep(target); }
      }
    });
    if ($('wv216LabType')) $('wv216LabType').addEventListener('change', (e) => { state.labPct = Number(e.target.value); renderCalc(); });
    if ($('wv216OpdSrc')) $('wv216OpdSrc').addEventListener('change', (e) => { state.opdPct = Number(e.target.value); renderCalc(); });
    root.querySelectorAll('.wv216-bill-inp').forEach((inp) => {
      if (inp.type === 'number') {
        inp.addEventListener('focus', () => { if (inp.value === '0') inp.value = ''; });
        inp.addEventListener('blur', () => { if (inp.value.trim() === '') inp.value = '0'; });
      }
    });
    root.querySelectorAll('[data-btype]').forEach((b) => b.addEventListener('click', () => {
      state.btype = b.dataset.btype;
      root.querySelectorAll('[data-btype]').forEach((x) => x.classList.toggle('active', x === b));
      renderSlabs(); renderBenefits(); renderCalc();
    }));
    $('wv216SlabSel').addEventListener('change', (e) => {
      state.slab = e.target.value;
      renderSlabInfo(); renderBenefits(); renderCalc();
    });
    root.querySelectorAll('[data-hmode]').forEach((b) => b.addEventListener('click', () => {
      state.hmode = b.dataset.hmode;
      root.querySelectorAll('[data-hmode]').forEach((x) => x.classList.toggle('active', x === b));
      // Do NOT auto-select the first hospital (e.g. Aaloey Phera) when switching tabs!
      if (state.selectedHosp && state.selectedHosp.hmode !== state.hmode && state.selectedHosp.__uid !== 'CUSTOM_NONEMP') {
        state.selectedHosp = null;
      }
      renderHospitals(); renderBenefits(); renderRates(); renderCalc();
    }));
    $('wv216HospSearch').addEventListener('input', (e) => {
      state.hospQuery = e.target.value;
      $('wv216ClearHosp').classList.toggle('wv216-hidden', !state.hospQuery.trim());
      renderHospitals();
    });
    $('wv216ClearHosp').addEventListener('click', () => {
      state.hospQuery = ''; $('wv216HospSearch').value = '';
      $('wv216ClearHosp').classList.add('wv216-hidden'); renderHospitals();
    });
    $('wv216ToStep2').addEventListener('click', () => goStep(2));
    $('wv216ToStep3').addEventListener('click', () => goStep(3));
    $('wv216AllRulesBtn').addEventListener('click', () => openRule('allRules'));

    $('wv216RateSearch').addEventListener('input', (e) => {
      state.rateQuery = e.target.value;
      $('wv216ClearRate').classList.toggle('wv216-hidden', !state.rateQuery.trim());
      renderRates();
    });
    $('wv216ClearRate').addEventListener('click', () => {
      state.rateQuery = ''; $('wv216RateSearch').value = '';
      $('wv216ClearRate').classList.add('wv216-hidden'); renderRates();
    });

    $('wv216BillToggle').addEventListener('change', (e) => {
      state.billingOn = e.target.checked;
      $('wv216BillWrap').classList.toggle('wv216-hidden', !state.billingOn);
      renderCalc();
    });
    root.querySelectorAll('[data-bmode]').forEach((b) => b.addEventListener('click', () => {
      state.bmode = b.dataset.bmode;
      root.querySelectorAll('[data-bmode]').forEach((x) => x.classList.toggle('active', x === b));
      $('wv216NonPkgBox').classList.toggle('wv216-hidden', state.bmode !== 'nonpkg');
      renderCalc();
    }));

    ['wv216StayDays', 'wv216DocVisits', 'wv216ActPkg', 'wv216ActImp', 'wv216ActTest', 'wv216ActMeds', 'wv216ActOpd', 'wv216ActInad'].forEach((id) => {
      $(id).addEventListener('input', (e) => {
        const map = {
          wv216StayDays: 'stayDays', wv216DocVisits: 'docVisits', wv216ActPkg: 'actPkg',
          wv216ActImp: 'actImp', wv216ActTest: 'actTest', wv216ActMeds: 'actMeds',
          wv216ActOpd: 'actOpd', wv216ActInad: 'actInad'
        };
        state[map[id]] = Math.max(0, Number(e.target.value) || 0);
        renderCalc();
      });
    });

    root.querySelectorAll('[data-rule]').forEach((b) => b.addEventListener('click', () => openRule(b.dataset.rule)));
$('wv216InadBtn').addEventListener('click', openInadCalcModal);

    $('wv216PrintBtn').addEventListener('click', () => window.print());
    $('wv216ShareBtn').addEventListener('click', shareEstimate);
    $('wv216ResetBtn').addEventListener('click', resetAll);
    $('wv216OpenClaimBtn').addEventListener('click', () => {
      if (typeof window.showPage === 'function') window.showPage('claimassistant');
      else window.location.href = '/wbhs-claim-assistant/';
    });

    // Duplicate Drawer events removed (v216Z) — #wv216OpenClaimBtn opens /wbhs-claim-assistant/ directly
    $('wv216CloseModal').addEventListener('click', closeModal);

    // Sync Inadmissible amount from real #inadQuickModal "Apply to Estimate"
    const syncFromLegacyInad = () => {
      setTimeout(() => {
        const totEl = $('inadQuickTotal');
        const totTxt = totEl ? String(totEl.textContent || '').replace(/[^0-9.]/g, '') : '';
        const legacyInad = $('wbhsInadAmt');
        const v = Math.max(0, Number(totTxt) || (legacyInad ? Number(legacyInad.value) : 0) || 0);
        if (true) {
          state.actInad = v;
          if ($('wv216ActInad')) $('wv216ActInad').value = v;
          if (!state.billingOn && v > 0) {
            state.billingOn = true;
            $('wv216BillToggle').checked = true;
            $('wv216BillWrap').classList.remove('wv216-hidden');
          }
          renderCalc();
          if (v > 0) toast('Inadmissible total applied: ₹' + Math.round(v).toLocaleString('en-IN'));
        }
      }, 60);
    };
    const applyBtn = $('applyInadQuickBtn') || $('inadQuickApplyBtn') || document.querySelector('#inadQuickModal button[id*="Apply"], #inadQuickModal button[id*="apply"]');
    if (applyBtn) applyBtn.addEventListener('click', syncFromLegacyInad);
    document.addEventListener('click', (e) => {
      if (e.target && e.target.closest && e.target.closest('#inadQuickModal') && /apply/i.test(e.target.textContent || '')) {
        syncFromLegacyInad();
      }
    });
    const legacyInad = $('wbhsInadAmt');
    if (legacyInad) legacyInad.addEventListener('input', syncFromLegacyInad);
  }

  
  /* === WBHS Care v219_C: Slide-in WBHS Cost Breakdown Drawer (vertical edge tab style + v216 live UX) === */
  window.__wbhsOpenV216BreakdownDrawer = function () {
    let bd = document.getElementById('wv216BdBackdrop');
    let dr = document.getElementById('wv216BdDrawer');
    if (!bd) {
      bd = document.createElement('div');
      bd.id = 'wv216BdBackdrop';
      bd.onclick = () => window.__wbhsCloseV216BreakdownDrawer();
      document.body.appendChild(bd);
    }
    if (!dr) {
      dr = document.createElement('aside');
      dr.id = 'wv216BdDrawer';
      dr.setAttribute('role', 'dialog');
      dr.setAttribute('aria-label', 'WBHS Cost Breakdown');
      dr.innerHTML =
        '<div class="wv216-bd-dr-head">' +
          '<strong>WBHS Cost Breakdown</strong>' +
          '<button type="button" class="wv216-bd-dr-close" onclick="window.__wbhsCloseV216BreakdownDrawer()">Swipe → or Tap &times;</button>' +
        '</div>' +
        '<div class="wv216-bd-dr-body">' +
          '<div class="wv216-bd-dr-kpis">' +
            '<div class="wv216-bd-kpi"><span>TOTAL</span><strong id="wv216BdTotal">₹0</strong></div>' +
            '<div class="wv216-bd-kpi ok"><span>ADMISSIBLE</span><strong id="wv216BdAdm">₹0</strong></div>' +
            '<div class="wv216-bd-kpi out"><span>OUT-OF-POCKET</span><strong id="wv216BdOop">₹0</strong></div>' +
          '</div>' +
          '<div class="wv216-bd-dr-card">' +
            '<div class="wv216-bd-dr-card-title">WBHS Cost Breakdown</div>' +
            '<div id="wv216BdChartSlot"></div>' +
            '<div class="wv216-bd-dr-rows">' +
              '<div><span>Applicable WBHS Rate</span><strong id="wv216BdApp">₹0</strong></div>' +
              '<div class="ok"><span>Cashless Covered</span><strong id="wv216BdCash">₹0</strong></div>' +
              '<div class="reimb"><span>Reimbursement Eligible</span><strong id="wv216BdReimb">₹0</strong></div>' +
              '<div class="bad"><span>Excess / Inadmissible</span><strong id="wv216BdExcess">₹0</strong></div>' +
            '</div>' +
            '<button type="button" class="wv216-btn-primary wv216-bd-dr-cta" onclick="window.__wbhsCloseV216BreakdownDrawer(); if(window.__wbhsV216GoStep) window.__wbhsV216GoStep(3);">View Full Summary →</button>' +
          '</div>' +
        '</div>';
      document.body.appendChild(dr);
      // Touch swipe-right to close drawer smoothly
      (function(panel) {
        let sx = 0, sy = 0, dx = 0, active = false;
        panel.addEventListener('touchstart', (e) => {
          if (e.touches.length !== 1) return;
          sx = e.touches[0].clientX; sy = e.touches[0].clientY; dx = 0; active = true;
          panel.style.transition = 'none';
        }, { passive: true });
        panel.addEventListener('touchmove', (e) => {
          if (!active) return;
          const cx = e.touches[0].clientX, cy = e.touches[0].clientY;
          const curDx = cx - sx, curDy = cy - sy;
          if (curDx > 0 && Math.abs(curDy) < 90) {
            dx = curDx;
            panel.style.transform = 'translateX(' + dx + 'px)';
          }
        }, { passive: true });
        const end = () => {
          if (!active) return;
          active = false;
          panel.style.transition = '';
          if (dx > 60) {
            panel.style.transform = '';
            window.__wbhsCloseV216BreakdownDrawer();
          } else {
            panel.style.transform = '';
          }
        };
        panel.addEventListener('touchend', end, { passive: true });
        panel.addEventListener('touchcancel', end, { passive: true });
      })(dr);

    }
    // Sync live values from v216 estimator DOM
    const getTxt = (id) => (document.getElementById(id)?.textContent || '₹0').trim();
    const tEl = document.getElementById('wv216BdTotal');
    const aEl = document.getElementById('wv216BdAdm');
    const oEl = document.getElementById('wv216BdOop');
    const liveCap = getTxt('wv216LiveCap');
    const liveAdm = getTxt('wv216LiveAdm');
    const liveOop = getTxt('wv216LiveOop');
    if (tEl) tEl.textContent = (liveCap !== '₹0' ? liveCap : getTxt('wv216SumTotal'));
    if (aEl) aEl.textContent = (liveAdm !== '₹0' ? liveAdm : getTxt('wv216SumAdm'));
    if (oEl) oEl.textContent = (liveOop !== '₹0' ? liveOop : getTxt('wv216SumOop'));
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    set('wv216BdApp', getTxt('wv216SumTotal'));
    set('wv216BdCash', getTxt('wv216SumAdm'));
    set('wv216BdReimb', getTxt('wv216SumReimb'));
    set('wv216BdExcess', getTxt('wv216SumOop'));
    const slot = document.getElementById('wv216BdChartSlot');
    const srcChart = document.getElementById('wv216QuickChart');
    if (slot) slot.innerHTML = srcChart ? srcChart.innerHTML : '';
    bd.classList.add('open');
    dr.classList.add('open');
  };
  window.__wbhsCloseV216BreakdownDrawer = function () {
    document.getElementById('wv216BdBackdrop')?.classList.remove('open');
    document.getElementById('wv216BdDrawer')?.classList.remove('open');
  };

  function syncV216CartTab(stepNum) {
    try {
      const bar = document.getElementById('wbhsEstCartBar');
      if (!bar) return;
      const onRates = document.getElementById('ratesPage')?.classList.contains('active');
      const s = stepNum !== undefined ? stepNum : (state.step || 1);
      const show = !!(onRates && window.innerWidth <= 768 && s !== 3);
      bar.classList.toggle('is-visible', show);
      const amtEl = document.getElementById('wbhsEstCartSummary');
      const liveSrc = document.getElementById('wv216SumTotal') || document.getElementById('wv216LiveApp') || document.getElementById('wv216LiveOop');
      if (amtEl && liveSrc) amtEl.textContent = (liveSrc.textContent || '₹0').trim();
    } catch (_) {}
  }
  window.__wbhsV216GoStep = function(n) { goStep(n); };
  window.__wbhsV216SyncCartTab = syncV216CartTab;
  if (!window.__wbhsV216CartObs) {
    window.__wbhsV216CartObs = true;
    const kick = () => { if (typeof window.__wbhsV216SyncCartTab === 'function') window.__wbhsV216SyncCartTab(); };
    window.addEventListener('resize', kick, { passive: true });
    window.addEventListener('scroll', kick, { passive: true });
    const rp = document.getElementById('ratesPage');
    if (rp && window.MutationObserver) {
      new MutationObserver(kick).observe(rp, { attributes: true, attributeFilter: ['class'] });
    }
    setTimeout(kick, 400);
    setTimeout(kick, 1200);
  }

  function goStep(n, skipScroll) {
    state.step = n;
    window.__wbhsEstCurrentStep = n;
    setTimeout(() => syncV216CartTab(n), 30);
    $('wv216Step1').classList.toggle('wv216-hidden', n !== 1);
    $('wv216Step2').classList.toggle('wv216-hidden', n !== 2);
    $('wv216Step3').classList.toggle('wv216-hidden', n !== 3);
    $('wbhsV216Root').querySelectorAll('.wv216-step-btn').forEach((b) => {
      const s = Number(b.dataset.step);
      const isDone = s < n;
      b.classList.toggle('active', s === n);
      b.classList.toggle('done', isDone);
      const numEl = b.querySelector('.wv216-step-num');
      if (numEl) numEl.textContent = isDone ? '✓' : String(s);
    });
    renderContext(); renderCalc();
    if (!skipScroll) {
      const rootEl = $('wbhsV216Root');
      if (rootEl) rootEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      else window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function renderSlabs() {
    const sel = $('wv216SlabSel');
    if (!sel) return;
    sel.innerHTML = Object.keys(SLABS).map((k) => {
      const lbl = state.btype === 'emp' ? SLABS[k].empLabel : SLABS[k].penLabel;
      return `<option value="${k}" ${state.slab === k ? 'selected' : ''}>${esc(lbl)}</option>`;
    }).join('');
    renderSlabInfo();
  }

  function renderSlabInfo() {
    const s = SLABS[state.slab] || SLABS['46k'];
    $('wv216EntPvt').textContent = s.pvt;
    $('wv216EntGovt').textContent = s.govt;
    $('wv216EntTmc').textContent = s.tmc;
  }

  function renderHospitals() {
    const q = state.hospQuery.trim().toLowerCase();
    const listEl = $('wv216HospList');
    const dymEl = $('wv216HospDym');
    const swEl = $('wv216HospSwitch');
    const selEl = $('wv216SelHosp');

    const h = state.selectedHosp;
    const searchWrap = $('wv216HospSearch')?.closest('.wv216-search-wrap');
    if (searchWrap) searchWrap.classList.toggle('wv216-hidden', Boolean(h));
    selEl.classList.toggle('wv216-is-empty', !h);
    if (!h) {
      selEl.innerHTML = state.hospitalsError
        ? `<div style="min-width:0">
            <div style="font-size:10px;font-weight:800;color:#991b1b;text-transform:uppercase;letter-spacing:.04em">Live Directory Unavailable</div>
            <div style="font-size:12.5px;font-weight:600;color:#991b1b;margin-top:2px">Unable to load live hospital list right now. Please check your connection and reload to avoid inaccurate estimates.</div>
          </div>`
        : `<div style="min-width:0">
            <div style="font-size:10px;font-weight:800;color:#64748b;text-transform:uppercase;letter-spacing:.04em">No Hospital Selected</div>
            <div style="font-size:12.5px;font-weight:600;color:#475569;margin-top:2px">Search above by hospital name or district and click to select.</div>
          </div>`;
    } else {
      selEl.innerHTML = `
        <div style="min-width:0">
          <div style="font-size:10px;font-weight:800;color:#6d28d9;text-transform:uppercase;letter-spacing:.04em">Selected Hospital</div>
          <div style="font-size:13.5px;font-weight:800;color:#0f172a;margin-top:2px">${esc(h.name_en)}</div>
          <div style="font-size:11px;color:#475569;margin-top:2px">${esc(h.district_location)} · ${esc(h.city_classification)} · ${esc(h.hco_class)}</div>
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">
          <span class="wv216-mult-pill" style="background:#6d28d9;color:#fff">${Math.round((h.mult || 1) * 100)}%</span>
          <button type="button" class="wv216-change-btn" id="wv216FocusHosp">Change</button>
        </div>
      `;
      $('wv216FocusHosp')?.addEventListener('click', () => { state.selectedHosp = null; state.hospQuery = ''; $('wv216HospSearch').value = ''; $('wv216ClearHosp').classList.add('wv216-hidden'); renderHospitals(); renderBenefits(); renderRates(); renderCalc(); setTimeout(() => $('wv216HospSearch')?.focus(), 40); });
    }

    if (!q) {
      listEl.classList.add('wv216-hidden');
      dymEl.classList.add('wv216-hidden');
      swEl.classList.add('wv216-hidden');
      return;
    }

    const modeRank = (m) => m === 'empanelled' ? 0 : m === 'govt' ? 1 : 2;
    const inMode = state.hospitals
      .filter((x) => x.hmode === state.hmode && (x.name_en.toLowerCase().includes(q) || x.district_location.toLowerCase().includes(q)))
      .sort((a, b) => modeRank(a.hmode) - modeRank(b.hmode) || a.name_en.localeCompare(b.name_en));
    if (inMode.length) {
      swEl.classList.add('wv216-hidden');
      dymEl.classList.add('wv216-hidden');
      listEl.classList.remove('wv216-hidden');
      listEl.innerHTML = inMode.slice(0, 12).map((x) => `
        <button type="button" class="wv216-hosp-item ${h && h.__uid === x.__uid ? 'selected' : ''}" data-huid="${esc(x.__uid)}">
          <div style="min-width:0">
            <div class="wv216-hosp-name">${esc(x.name_en)}</div>
            <div class="wv216-hosp-meta">${esc(x.district_location)} · ${esc(x.city_classification)} · ${esc(x.hco_class)}</div>
          </div>
          <span class="wv216-mult-pill">${Math.round((x.mult || 1) * 100)}%</span>
        </button>
      `).join('');
      listEl.querySelectorAll('[data-huid]').forEach((btn) => btn.addEventListener('click', () => {
        const picked = state.hospitals.find((x) => x.__uid === btn.dataset.huid);
        if (picked) {
          state.selectedHosp = picked;
          state.hospQuery = ''; $('wv216HospSearch').value = '';
          $('wv216ClearHosp').classList.add('wv216-hidden');
          renderHospitals(); renderBenefits(); renderRates(); renderCalc();
        }
      }));
      return;
    }

    // Check other modes
    const otherHit = state.hospitals.find((x) => x.hmode !== state.hmode && (x.name_en.toLowerCase().includes(q) || x.district_location.toLowerCase().includes(q)));
    if (otherHit) {
      swEl.classList.remove('wv216-hidden');
      swEl.innerHTML = `<button type="button" class="wv216-switch-hint" id="wv216SwBtn">Found "${esc(otherHit.name_en)}" in ${otherHit.hmode === 'empanelled' ? 'Empanelled Pvt' : otherHit.hmode === 'govt' ? 'Govt / Aided' : 'Non-Empanelled'} — Switch →</button>`;
      $('wv216SwBtn')?.addEventListener('click', () => {
        state.hmode = otherHit.hmode; state.selectedHosp = otherHit;
        $('wbhsV216Root').querySelectorAll('[data-hmode]').forEach((b) => b.classList.toggle('active', b.dataset.hmode === state.hmode));
        state.hospQuery = ''; $('wv216HospSearch').value = '';
        renderHospitals(); renderBenefits(); renderRates(); renderCalc();
      });
    } else {
      swEl.classList.add('wv216-hidden');
    }

    if (state.hmode === 'non') {
      listEl.classList.add('wv216-hidden');
      dymEl.classList.remove('wv216-hidden');
      dymEl.innerHTML = `
        <div class="wv216-custom-nonemp" style="width:100%">
          <div style="min-width:0">
            <div style="font-size:12.5px;font-weight:800;color:#2e1065">${esc(state.hospQuery.trim())}</div>
            <div style="font-size:11px;color:#5b21b6">Non-Empanelled Private Hospital · Emergency reimbursement capped at Tier-III (80%) · No Cashless</div>
          </div>
          <button type="button" class="wv216-btn-primary" id="wv216PickCustomNon" style="width:auto;min-height:34px;padding:0 12px;font-size:11.5px">✓ Select This Hospital</button>
        </div>
      `;
      $('wv216PickCustomNon')?.addEventListener('click', () => {
        state.selectedHosp = {
          __uid: 'CUSTOM_NONEMP',
          hco_code: 'NON-EMP',
          name_en: state.hospQuery.trim(),
          district_location: 'West Bengal',
          city_classification: 'Tier-III',
          hco_class: 'Non-Empanelled Pvt',
          hmode: 'non',
          mult: 0.80,
          cashless_facility: 'No'
        };
        state.hospQuery = ''; $('wv216HospSearch').value = '';
        $('wv216ClearHosp').classList.add('wv216-hidden');
        renderHospitals(); renderBenefits(); renderRates(); renderCalc();
        toast('Selected as Non-Empanelled Hospital ✓');
      });
      return;
    }

    // Fuzzy Did you mean?
    listEl.classList.add('wv216-hidden');
    const scored = state.hospitals
      .map((x) => ({ x, d: Math.min(levenshtein(q, x.name_en.slice(0, q.length + 5)), ...x.name_en.split(/\s+/).map((w) => levenshtein(q, w))) }))
      .filter((o) => o.d <= 3)
      .sort((a, b) => a.d - b.d)
      .slice(0, 4);
    if (scored.length) {
      dymEl.classList.remove('wv216-hidden');
      dymEl.innerHTML = `<span class="wv216-dym-title">💡 Did you mean?</span>` + scored.map((o) => `<button type="button" class="wv216-dym-pill" data-huid="${esc(o.x.__uid)}">${esc(o.x.name_en)}</button>`).join('');
      dymEl.querySelectorAll('[data-huid]').forEach((btn) => btn.addEventListener('click', () => {
        const picked = state.hospitals.find((x) => x.__uid === btn.dataset.huid);
        if (picked) {
          state.hmode = picked.hmode; state.selectedHosp = picked;
          $('wbhsV216Root').querySelectorAll('[data-hmode]').forEach((b) => b.classList.toggle('active', b.dataset.hmode === state.hmode));
          state.hospQuery = ''; $('wv216HospSearch').value = '';
          $('wv216ClearHosp').classList.add('wv216-hidden');
          renderHospitals(); renderBenefits(); renderRates(); renderCalc();
        }
      }));
    } else if (state.hmode === 'non') {
      dymEl.classList.remove('wv216-hidden');
      dymEl.innerHTML = `
        <div class="wv216-custom-nonemp" style="width:100%">
          <div style="min-width:0">
            <div style="font-size:12.5px;font-weight:800;color:#2e1065">${esc(state.hospQuery.trim())}</div>
            <div style="font-size:11px;color:#5b21b6">Non-Empanelled Private Hospital · Emergency reimbursement capped at Tier-III (80%) · No Cashless</div>
          </div>
          <button type="button" class="wv216-btn-primary" id="wv216PickCustomNon" style="width:auto;min-height:34px;padding:0 12px;font-size:11.5px">✓ Select This Hospital</button>
        </div>
      `;
      $('wv216PickCustomNon')?.addEventListener('click', () => {
        state.selectedHosp = {
          __uid: 'CUSTOM_NONEMP',
          hco_code: 'NON-EMP',
          name_en: state.hospQuery.trim(),
          district_location: 'West Bengal',
          city_classification: 'Tier-III',
          hco_class: 'Non-Empanelled Pvt',
          hmode: 'non',
          mult: 0.80,
          cashless_facility: 'No'
        };
        state.hospQuery = ''; $('wv216HospSearch').value = '';
        $('wv216ClearHosp').classList.add('wv216-hidden');
        renderHospitals(); renderBenefits(); renderRates(); renderCalc();
        toast('Selected as Non-Empanelled Hospital ✓');
      });
    } else {
      dymEl.classList.remove('wv216-hidden');
      dymEl.innerHTML = `
        <div class="wv216-custom-nonemp" style="width:100%">
          <div style="min-width:0">
            <div style="font-size:12.5px;font-weight:800;color:#2e1065">${esc(state.hospQuery.trim())}</div>
            <div style="font-size:11px;color:#5b21b6">Not in WBHS empanelled list — select as <strong>Non-Empanelled Private Hospital</strong> (Tier-III 80% emergency cap · No Cashless).</div>
          </div>
          <button type="button" class="wv216-btn-primary" id="wv216PickCustomNon" style="width:auto;min-height:34px;padding:0 12px;font-size:11.5px">✓ Select as Non-Empanelled</button>
        </div>
      `;
      $('wv216PickCustomNon')?.addEventListener('click', () => {
        state.hmode = 'non';
        $('wbhsV216Root').querySelectorAll('[data-hmode]').forEach((b) => b.classList.toggle('active', b.dataset.hmode === 'non'));
        state.selectedHosp = {
          __uid: 'CUSTOM_NONEMP',
          hco_code: 'NON-EMP',
          name_en: state.hospQuery.trim(),
          district_location: 'West Bengal',
          city_classification: 'Tier-III',
          hco_class: 'Non-Empanelled Pvt',
          hmode: 'non',
          mult: 0.80,
          cashless_facility: 'No'
        };
        state.hospQuery = ''; $('wv216HospSearch').value = '';
        $('wv216ClearHosp').classList.add('wv216-hidden');
        renderHospitals(); renderBenefits(); renderRates(); renderCalc();
        toast('Selected as Non-Empanelled Hospital ✓');
      });
    }
  }

  function renderBenefits() {
    const h = state.selectedHosp;
    const s = SLABS[state.slab] || SLABS['46k'];
    if (!h) {
      $('wv216BenHosp').textContent = 'Select a Hospital';
      $('wv216BenMeta').textContent = 'Benefits update automatically after selection';
      $('wv216BenMult').textContent = '—';
      $('wv216GotList').innerHTML = `<li>• Eligible ward: ${esc(s.pvt)} (Empanelled Pvt) / ${esc(s.govt)} (Govt)</li><li>• Cashless IPD up to ₹5,00,000 at empanelled private hospitals</li><li>• Pre &amp; Post-hospitalization (30+30 days)</li>`;
      $('wv216NotList').innerHTML = `<li>• Search &amp; select a hospital on the left to see exact tier &amp; cashless status</li>`;
      return;
    }
    $('wv216BenHosp').textContent = h.name_en;
    $('wv216BenMeta').textContent = `${h.district_location} · ${h.city_classification} · ${h.hco_class}`;
    $('wv216BenMult').textContent = `${Math.round((h.mult || 1) * 100)}% Rate`;

    const got = h.hmode === 'govt'
      ? [`Eligible bed: ${s.govt}`, 'Free / fixed official Govt charges apply', 'Full WBHS reimbursement for approved medicines/tests not supplied by hospital', 'Pre & Post-hospitalization bills (30+30 days)']
      : h.hmode === 'non'
      ? ['Emergency admission eligible with proper certification', 'Reimbursement capped strictly at WBHS Approved Rates (Tier-III base)', 'Pre & Post-hospitalization (30+30 days) for emergency stay']
      : [`Eligible ward: ${s.pvt}`, 'Cashless IPD up to ₹5,00,000 per hospitalisation (81-F)', `Approved Rates at ${Math.round((h.mult || 1) * 100)}% (${h.city_classification})`, 'Pre & Post-hospitalization (30+30 days)'];

    const not = h.hmode === 'govt'
      ? ['Upgrading voluntarily above entitled cabin class', 'Non-medical / inadmissible comfort items (5006-F)']
      : h.hmode === 'non'
      ? ['NO cashless facility at non-empanelled hospitals', 'Any amount billed above WBHS Approved Rate cap', 'Inadmissible items (5006-F) & planned non-emergency stays']
      : ['Inadmissible / non-medical items (5006-F)', 'Voluntary ward upgrade differential above entitled bed', 'OPD claims outside the 24 enlisted diseases'];

    $('wv216GotList').innerHTML = got.map((x) => `<li>• ${esc(x)}</li>`).join('');
    $('wv216NotList').innerHTML = not.map((x) => `<li>• ${esc(x)}</li>`).join('');
  }

  function renderContext() {
    const h = state.selectedHosp;
    const s = SLABS[state.slab] || SLABS['46k'];
    $('wv216CtxText').textContent = h
      ? `${h.name_en} (${h.city_classification} · ${Math.round((h.mult || 1) * 100)}%)  |  ${h.hmode === 'govt' ? s.govt : s.pvt}`
      : `No hospital selected (Tier-I base preview)  |  ${s.pvt}`;
  }

  
  const SPECIALTIES = [
    { id: 'lab', lbl: 'Lab & blood tests', re: /blood|cbc|haemogram|hemogram|hba1c|glucose|sugar|lipid|cholesterol|thyroid|tsh|t3|t4|lft|kft|rft|urea|creatinine|bilirubin|serum|plasma|urine|stool|sputum|swab|semen|fluid|csf|culture|elisa|pcr|antigen|antibody|vitamin|ferritin|iron|folate|b12|esr|crp|prothrombin|aptt|inr|d-?dimer|widal|dengue|malaria|hbsag|hiv|hcv|vdrl|assay|panel|profile|smear|histopath|cytolog|fnac|biopsy/i },
    { id: 'gastro', lbl: 'Stomach & gut', re: /stomach|gastro|abdom|liver|gall|chole|appendi|hernia|colon|bowel|rect|haemorrhoid|hemorrhoid|piles|fissure|fistula|pancrea|oesophag|esophag|colect|laparo|gastrect|ulcer|endoscop|ercp|spleen/i },
    { id: 'renal', lbl: 'Kidney & urology', re: /kidney|renal|urolog|bladder|ureter|prostat|turp|pcnl|ursl|dialys|haemodial|lithotrip|nephr|hydrocel|phimos|urethra|testic|stone|cystoscop/i },
    { id: 'eye', lbl: 'Eye', re: /eye|cataract|phaco|\biol\b|retina|glaucoma|cornea|vitrect|ocul|ophthalm|squint|lasik|pterygium|iridect|ptosis|ectropion|entropion|lensect/i },
    { id: 'ent', lbl: 'Ear, nose & throat', re: /\bent\b|ear\b|tympan|mastoid|sinus|nasal|septo|tonsil|adenoid|laryn|pharyn|throat|vocal|rhino|tracheostom|sub\s*mandib|parotid|ranula|tongue|audiom|speech\s*therapy/i },
    { id: 'ortho', lbl: 'Bones & joints', re: /knee|hip|tkr|thr|bone|joint|fracture|ortho|femur|tibia|ligament|arthro|shoulder|elbow|ankle|wrist|amputat|tendon|menisc|strapping|bandage|sling|plaster|\bpop\b/i },
    { id: 'scan', lbl: 'Scans & X-ray', re: /\bmri\b|\bct\b|hrct|cect|ncct|x-?ray|xray|\busg\b|ultrasound|sonograph|doppler|mammogr|pet\s*scan|pet[- ]?ct|dexa|fluoroscop|radiograph|barium|scan\b/i },
    { id: 'dental', lbl: 'Dental', re: /dental|tooth|teeth|root\s*canal|rct|crown|denture|mandib|maxill|periodont|orthodont|molar|gingiv|opg\b|fluoride|veneer/i },
    { id: 'heart', lbl: 'Heart', re: /cardiac|heart|cabg|bypass|angio|ptca|stent|pacemaker|valve|coronary|ecg|ekg|echo|tmt|pericard|aortic|fontan|glenn|holter/i },
    { id: 'neuro', lbl: 'Brain & spine', re: /brain|craniot|neuro|spine|spinal|laminect|discect|cervical|lumbar|nerve|shunt|hydrocephal|intracran|meningioma|palsy|skull|eeg|emg|ncv/i },
    { id: 'maternity', lbl: 'Women & maternity', re: /caesar|cesar|lscs|delivery|pregnan|uter|ovar|hysterect|fibroid|gynaec|gynec|cervix|matern|episiotom|d\s*&\s*c|placenta|ectopic|vulv|vagin|breast|salp?hing|iud/i },
    { id: 'skin', lbl: 'Skin, burns & minor', re: /skin|dermat|mole|corn|wart|molluscum|keloid|scar\b|burn|graft|flap|plastic|lipoma|cyst|abscess|dressing|suture|wound|nail\b|debrid/i },
    { id: 'ward', lbl: 'Ward, ICU & consult', re: /\bicu\b|\bccu\b|\bhdu\b|ward|room|cabin|bed\b|consult|visit|ventilator|oxygen|incubator/i },
    { id: 'child', lbl: 'Kids & newborn', re: /nursery|sncu|neonate|newborn|phototherap|paediatr|pediatr|congenital|omphalocele|hirsch/i },
    { id: 'physio', lbl: 'Physiotherapy & rehab', re: /physiotherap|traction|diathermy|wax\s*bath|ultra\s*sonic|ift\b|infra\s*red|muscle\s*stimulat|whirl\s*pool|gait|tilt\s*train|pemf|shock\s*wave/i },
    { id: 'cancer', lbl: 'Cancer care', re: /cancer|chemo|onco|carcinoma|malignan|radiother|brachyther|lymphoma|leukaem|sarcoma|mastect|tumour|tumor/i },
    { id: 'chest', lbl: 'Chest & lungs', re: /lung|pulmon|chest|thorac|pleur|bronch|trachea|asthma|copd|pneumon|empyema|spirometr|pft\b|feno|ebus/i }
  ];

  // Official WBHS 70-F 5-digit department code mapping (covers 2,399/2,399 verified rates (2,213 Proc/Inv + 186 Implants) with 0 unmapped)
  const SPEC_CODE_MAP = {
    '01001': 'ward', '01002': 'skin', '01003': 'ent', '01004': 'eye', '01005': 'lab',
    '01006': 'ortho', '01007': 'physio', '01008': 'dental', '01009': 'ward', '01010': 'ward',
    '01011': 'skin', '01012': 'maternity', '01013': 'skin', '01016': 'gastro', '01017': 'ent',
    '01018': 'ent', '01019': 'maternity', '01020': 'chest', '01021': 'heart', '01022': 'gastro',
    '01023': 'gastro', '01024': 'renal', '01025': 'skin', '01026': 'ortho', '01027': 'neuro',
    '01029': 'child', '01030': 'gastro', '01031': 'cancer', '01032': 'cancer', '01034': 'cancer',
    '01035': 'cancer', '01036': 'ward', '01038': 'lab',
    '02002': 'ent', '02003': 'eye', '02005': 'dental', '02006': 'lab', '02007': 'scan',
    '02009': 'scan', '02010': 'lab', '02011': 'lab', '02012': 'lab', '02013': 'lab',
    '02014': 'lab', '02015': 'lab', '02020': 'heart', '02021': 'gastro', '02022': 'renal',
    '02023': 'ortho', '02024': 'neuro', '02025': 'scan', '02026': 'maternity', '02027': 'gastro',
    '02028': 'scan', '02029': 'scan', '02030': 'scan', '02031': 'lab', '02032': 'scan',
    '02033': 'lab',
    '03001': 'heart', '03002': 'eye', '03003': 'ent', '03004': 'neuro',
    '03005': 'ortho', '03006': 'gastro', '03007': 'dental', '03008': 'chest'
  };
  const SPEC_EXACT_MAP = {
    '02001005': 'ortho', '02001006': 'heart', '02001007': 'neuro', '02001008': 'heart',
    '02001009': 'neuro', '02001010': 'lab',
    '02019001': 'ent', '02019006': 'chest', '02019012': 'heart', '02019014': 'heart',
    '02019026': 'chest', '02019027': 'chest', '02019028': 'chest', '02019029': 'chest', '02019030': 'chest',
    '03006013': 'renal', '03006014': 'renal', '03006015': 'renal', '03006019': 'renal'
  };

  function fmtRateCell(r, amount) {
    if (r.type !== 'Implant') return fmt(amount);
    if (r.rate_type === 'nppa') {
      return '<span class="wv216-imp-tag wv216-imp-nppa">As per NPPA</span><span class="wv216-imp-sub">Invoice or NPPA, whichever less</span>';
    }
    if (r.rate_type === 'unlisted') {
      return '<span class="wv216-imp-tag wv216-imp-unlisted">Actual / Unlisted</span><span class="wv216-imp-sub">Actual invoice or NPPA, whichever less</span>';
    }
    if (r.rate_type === 'fixed_plus_gst' || r.gst_extra) {
      return `${fmt(amount)}<span class="wv216-imp-tag wv216-imp-gst">+GST</span><span class="wv216-imp-sub">Cap + GST · invoice or cap</span>`;
    }
    if (amount > 0) {
      return `${fmt(amount)}<span class="wv216-imp-sub">Ceiling · invoice or cap</span>`;
    }
    return '<span class="wv216-imp-tag wv216-imp-unlisted">Actual / Unlisted</span><span class="wv216-imp-sub">Actual invoice or NPPA, whichever less</span>';
  }

  function openImplantRuleModal() {
    const html = `
      <p style="margin:0 0 10px;color:#334155">As per <strong>WBHS Revised Rates 70-F(MED)WB (Annexure-II, Point 2)</strong>, Section 03 Implants follow these billing rules:</p>
      <ul style="margin:0 0 12px;padding-left:18px;color:#1e293b;line-height:1.55">
        <li><strong>Same rate in every tier &amp; class:</strong> Approved implant ceiling rates apply uniformly across Tier-I, Tier-II, Tier-III cities and all HCO classifications (no 90%/80% reduction).</li>
        <li><strong>Fixed ceiling:</strong> Reimbursed at actual invoice amount or the approved WBHS ceiling rate, whichever is lower.</li>
        <li><strong>Fixed + GST:</strong> GST is admissible extra over the listed ceiling amount where printed as <code>+ GST</code>; final payment is still actual invoice or ceiling + GST, whichever is lower.</li>
        <li><strong>As per NPPA / Unlisted:</strong> Reimbursed at actual invoice amount or the applicable NPPA ceiling rate, whichever is lower. Attach the original implant invoice, sticker/batch number &amp; warranty card with the claim.</li>
      </ul>
      <div style="font-size:11.5px;color:#64748b;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:8px 10px">
        Tip: For <strong>+GST</strong>, <strong>NPPA</strong>, or <strong>Unlisted</strong> implants, enter the actual bill amount under <em>Billing Mode → Implant Bill</em> to compare against your cashless limit.
      </div>`;
    openModal('WBHS Implant Billing Rules', '70-F(MED)WB · Annexure-II', html);
  }

  function fmtImpBadgeShort(r, amount) {
    if (r.type !== 'Implant') return fmt(amount);
    if (r.rate_type === 'nppa') return 'NPPA';
    if (r.rate_type === 'unlisted') return 'Actual';
    if (r.rate_type === 'fixed_plus_gst' || r.gst_extra) return `${fmt(amount)}+GST`;
    return amount > 0 ? fmt(amount) : 'Actual';
  }

  function classifySpec(r) {
    const code = String(r.k || '').trim();
    if (SPEC_EXACT_MAP[code]) return SPEC_EXACT_MAP[code];
    const pref = code.slice(0, 5);
    if (SPEC_CODE_MAP[pref]) return SPEC_CODE_MAP[pref];
    const txt = (r.n || '') + ' ' + code;
    for (const sp of SPECIALTIES) {
      if (sp.re.test(txt)) return sp.id;
    }
    return 'other';
  }

  function renderRates() {
    const all = state.rates;
    const cntProc = all.filter((r) => r.type === 'Procedure').length;
    const cntInv = all.filter((r) => r.type === 'Investigation').length;
    const cntImp = all.filter((r) => r.type === 'Implant').length;

    const specCounts = {};
    all.forEach((r) => { const sid = classifySpec(r); specCounts[sid] = (specCounts[sid] || 0) + 1; });

    const specSel = $('wv216SpecSel');
    if (specSel) {
      const curVal = state.filterVal || (state.spec !== 'all' ? 'spec:' + state.spec : (state.cat !== 'all' ? 'cat:' + state.cat : 'all'));
      let html = `<option value="all" ${curVal === 'all' ? 'selected' : ''}>All Specialties (${all.length})</option>`;
      html += `<option value="cat:Procedure" ${curVal === 'cat:Procedure' ? 'selected' : ''}>All Procedures (${cntProc})</option>`;
      html += `<option value="cat:Investigation" ${curVal === 'cat:Investigation' ? 'selected' : ''}>All Tests &amp; Scans (${cntInv})</option>`;
      if (cntImp > 0) html += `<option value="cat:Implant" ${curVal === 'cat:Implant' ? 'selected' : ''}>All Implants (${cntImp})</option>`;
      html += `<optgroup label="By Specialty">`;
      SPECIALTIES.forEach((sp) => {
        const c = specCounts[sp.id] || 0;
        if (c > 0) {
          const v = 'spec:' + sp.id;
          html += `<option value="${v}" ${curVal === v ? 'selected' : ''}>${esc(sp.lbl)} (${c})</option>`;
        }
      });
      if (specCounts.other > 0) {
        const v = 'spec:other';
        html += `<option value="${v}" ${curVal === v ? 'selected' : ''}>Other (${specCounts.other})</option>`;
      }
      html += `</optgroup>`;
      if (specSel.innerHTML !== html) specSel.innerHTML = html;
      specSel.onchange = (e) => {
        const val = e.target.value;
        state.filterVal = val;
        state.expandedGroups = {};
        if (val === 'all') { state.cat = 'all'; state.spec = 'all'; }
        else if (val.startsWith('cat:')) { state.cat = val.slice(4); state.spec = 'all'; }
        else if (val.startsWith('spec:')) { state.cat = 'all'; state.spec = val.slice(5); }
        renderRates();
      };
    }

    const q = state.rateQuery.trim().toLowerCase();
    const dymBox = $('wv216RateDym');
    let extraTerms = [];
    const matchedAliases = [];
    if (q) {
      ALIASES.forEach((a) => {
        if (a.re.test(q)) { extraTerms.push(...a.terms); matchedAliases.push(a.label); }
      });
    }
    if (matchedAliases.length) {
      dymBox.classList.remove('wv216-hidden');
      dymBox.innerHTML = `<span class="wv216-dym-title">💡 Did you mean?</span>` + matchedAliases.map((lbl) => `<button type="button" class="wv216-dym-pill" data-al="${esc(lbl)}">${esc(lbl)}</button>`).join('');
      dymBox.querySelectorAll('[data-al]').forEach((b) => b.addEventListener('click', () => {
        const key = b.dataset.al.split('(')[0].trim();
        state.rateQuery = key; $('wv216RateSearch').value = key; renderRates();
      }));
    } else {
      dymBox.classList.add('wv216-hidden');
    }

    let list = all.filter((r) => (state.cat === 'all' || r.type === state.cat) && (state.spec === 'all' || classifySpec(r) === state.spec));
    if (q) {
      const terms = [q, ...extraTerms];
      list = list.filter((r) => {
        const hay = (r.n + ' ' + r.k).toLowerCase();
        return terms.some((t) => hay.includes(t));
      });
    }

    const specLblMap = {};
    SPECIALTIES.forEach((sp) => { specLblMap[sp.id] = sp.lbl; });
    const chosenKeys = new Set(state.basket.map((b) => b.k));
    const el = $('wv216RateList');
    if (!list.length) {
      el.innerHTML = `<div style="padding:22px;text-align:center;color:#64748b;font-size:12.5px">No rates found for "${esc(state.rateQuery)}". Try terms like <strong>c-section</strong>, <strong>cataract</strong>, <strong>MRI</strong> or <strong>knee</strong>.</div>`;
    } else {
      const groups = [
        { type: 'Procedure', title: 'Procedures', cls: 'proc', items: list.filter((r) => r.type === 'Procedure') },
        { type: 'Investigation', title: 'Tests & Scans', cls: 'inv', items: list.filter((r) => r.type === 'Investigation') },
        { type: 'Implant', title: 'Implants', cls: 'imp', items: list.filter((r) => r.type === 'Implant') }
      ].filter((g) => g.items.length > 0);

      const expanded = state.expandedGroups || {};
      const perGroupLimit = q ? 80 : 40;

      el.innerHTML = groups.map((g) => {
        const isExp = !!expanded[g.type];
        const shown = isExp ? g.items : g.items.slice(0, perGroupLimit);
        const rem = g.items.length - shown.length;
        const impBtn = g.type === 'Implant'
          ? ` <button type="button" class="wv216-imp-info-btn" data-imp-info="1" aria-label="Implant billing rules" title="Implant billing rules">i</button>`
          : '';
        const impNote = g.type === 'Implant'
          ? `<div class="wv216-imp-note">Same ceiling rate in all tiers &amp; classes · Paid at actual invoice or approved/NPPA rate, whichever is less.</div>`
          : '';
        const head = `<div class="wv216-grp-head wv216-grp-${g.cls}"><span>${esc(g.title)}${impBtn}</span><span class="wv216-grp-cnt">${g.items.length}</span></div>${impNote}`;
        const rowsHtml = shown.map((r) => {
          const app = getApplicableRate(r);
          const added = chosenKeys.has(r.k);
          const spLbl = specLblMap[classifySpec(r)] || '';
          return `
            <div class="wv216-rate-row">
              <div style="min-width:0">
                <div class="wv216-rate-name">${esc(r.n)}</div>
                <div class="wv216-rate-meta"><span>Code: ${esc(r.k)}</span>${spLbl ? `<span class="wv216-spec-mini">${esc(spLbl)}</span>` : ''}</div>
              </div>
              <div class="wv216-rate-tier1">${r.type === 'Implant' ? '<span style="font-size:10.5px;color:#64748b">All tiers</span>' : fmt(r.t1)}</div>
              <div class="wv216-rate-app">${fmtRateCell(r, app)}</div>
              <div class="wv216-rate-act">
                <button type="button" class="wv216-add-btn ${added ? 'added' : ''}" data-addk="${esc(r.k)}">${added ? '✓ Added' : '+ Add'}</button>
              </div>
            </div>
          `;
        }).join('');
        const moreBtn = rem > 0
          ? `<button type="button" class="wv216-grp-more" data-more="${g.type}">Show all ${g.items.length} ${esc(g.title)} (+${rem} more)</button>`
          : '';
        return head + rowsHtml + moreBtn;
      }).join('');

      el.querySelectorAll('[data-addk]').forEach((b) => b.addEventListener('click', () => {
        const k = b.dataset.addk;
        const idx = state.basket.findIndex((x) => x.k === k);
        if (idx >= 0) state.basket.splice(idx, 1);
        else {
          const item = state.rates.find((x) => x.k === k);
          if (item) state.basket.push(item);
        }
        renderRates(); renderCalc();
      }));
      el.querySelectorAll('[data-more]').forEach((b) => b.addEventListener('click', () => {
        state.expandedGroups = Object.assign({}, state.expandedGroups, { [b.dataset.more]: true });
        renderRates();
      }));
      el.querySelectorAll('[data-imp-info]').forEach((b) => b.addEventListener('click', (e) => {
        e.stopPropagation();
        openImplantRuleModal();
      }));
    }
    renderBasketChips();
  }

  function computeBasketWithMultiRule() {
    const procs = state.basket
      .filter((x) => x.type === 'Procedure')
      .map((x) => ({ item: x, base: getApplicableRate(x) }))
      .sort((a, b) => b.base - a.base)
      .map((o, idx) => {
        const autoPct = idx === 0 ? 1.0 : idx === 1 ? 0.5 : 0.25;
        const pct = typeof o.item.__pctOverride === 'number' ? o.item.__pctOverride : autoPct;
        const qty = Math.max(1, Number(o.item.__qty) || 1);
        return { ...o, pct, qty, final: Math.round(o.base * pct * qty) };
      });
    const others = state.basket
      .filter((x) => x.type !== 'Procedure')
      .map((x) => {
        const qty = Math.max(1, Number(x.__qty) || 1);
        const base = getApplicableRate(x);
        return { item: x, base, pct: 1.0, qty, final: Math.round(base * qty) };
      });
    return { procs, others, all: [...procs, ...others] };
  }

  function renderBasketChips() {
    const box = $('wv216BasketChips');
    if (!state.basket.length) { box.classList.add('wv216-hidden'); box.innerHTML = ''; return; }
    const { all } = computeBasketWithMultiRule();
    box.classList.remove('wv216-hidden');
    const procCount = all.filter((o) => o.item.type === 'Procedure').length;
    box.innerHTML = all.map((o) => {
      const pVal = Math.round(o.pct * 100);
      const isRecurring = o.item.type === 'Investigation' || /dialysis|sitting|session|chemo|radio|dressing|visit/i.test(o.item.n);
      const pctCtrl = (o.item.type === 'Procedure' && procCount >= 2)
        ? `<select class="wv216-chip-sel" data-pctk="${esc(o.item.k)}" aria-label="Procedure rule">
             <option value="100" ${pVal===100?'selected':''}>1st / Primary (100%)</option>
             <option value="75" ${pVal===75?'selected':''}>Addl. Same Setting (75%)</option>
             <option value="50" ${pVal===50?'selected':''}>2nd Site / OT (50%)</option>
             <option value="25" ${pVal===25?'selected':''}>3rd &amp; Later (25%)</option>
           </select>`
        : (o.item.type === 'Procedure' ? `<span class="wv216-chip-pct">100%</span>` : '');
      const qtyCtrl = isRecurring
        ? `<span class="wv216-qty"><button type="button" data-qminus="${esc(o.item.k)}" aria-label="Decrease qty">−</button><span>${o.qty}</span><button type="button" data-qplus="${esc(o.item.k)}" aria-label="Increase qty">+</button></span>`
        : '';
      return `<span class="wv216-chip">${pctCtrl}<span>${esc(o.item.n.slice(0, 38))}</span>${qtyCtrl}<strong>${fmtImpBadgeShort(o.item, o.final)}</strong><button type="button" class="wv216-chip-rm" data-rmk="${esc(o.item.k)}" aria-label="Remove">×</button></span>`;
    }).join('');
    box.querySelectorAll('[data-pctk]').forEach((sel) => sel.addEventListener('change', (e) => {
      const item = state.basket.find((x) => x.k === sel.dataset.pctk);
      if (item) { item.__pctOverride = Number(e.target.value) / 100; renderCalc(); }
    }));
    box.querySelectorAll('[data-qminus]').forEach((b) => b.addEventListener('click', () => {
      const it = state.basket.find((x) => x.k === b.dataset.qminus);
      if (it) { it.__qty = Math.max(1, (Number(it.__qty) || 1) - 1); renderCalc(); }
    }));
    box.querySelectorAll('[data-qplus]').forEach((b) => b.addEventListener('click', () => {
      const it = state.basket.find((x) => x.k === b.dataset.qplus);
      if (it) { it.__qty = Math.min(99, (Number(it.__qty) || 1) + 1); renderCalc(); }
    }));
    box.querySelectorAll('[data-rmk]').forEach((b) => b.addEventListener('click', () => {
      state.basket = state.basket.filter((x) => x.k !== b.dataset.rmk);
      renderRates(); renderCalc();
    }));
  }

  function renderCalc() {
    const h = state.selectedHosp || { name_en: 'No hospital selected', city_classification: 'Tier-I', mult: 1.0, hmode: 'empanelled', hco_class: '' };
    const s = SLABS[state.slab] || SLABS['46k'];
    const { procs, all } = computeBasketWithMultiRule();
    const rateCap = all.reduce((sum, o) => sum + o.final, 0);

    const wardCap = (state.billingOn && state.bmode === 'nonpkg') ? state.stayDays * s.wardRate : 0;
    const docCap = (state.billingOn && state.bmode === 'nonpkg') ? state.stayDays * state.docVisits * 350 : 0;
    if ($('wv216WardCap')) $('wv216WardCap').textContent = fmt(wardCap);
    if ($('wv216DocCap')) $('wv216DocCap').textContent = fmt(docCap);

    const totalCap = rateCap + wardCap + docCap;
    // Show Lab Type / OPD Source dropdowns ONLY when user enters an amount > 0
    if ($('wv216LabType')) $('wv216LabType').classList.toggle('wv216-hidden', !(state.billingOn && state.actTest > 0));
    if ($('wv216OpdSrc')) $('wv216OpdSrc').classList.toggle('wv216-hidden', !(state.billingOn && state.actOpd > 0));

    let cashlessCovered = 0;
    let reimbEligible = 0;
    let oop = 0;
    let excessOverCap = 0;
    let nonAdmExtra = 0;
    const isEmpPvt = (h.hmode === 'emp' || h.hmode === 'pvt' || !h.hmode);
    const cashlessLimit = 500000;

    if (state.billingOn) {
      const effPkgBill = state.actPkg > 0 ? state.actPkg : totalCap;
      const pkgAdm = totalCap > 0 ? Math.min(effPkgBill, totalCap) : effPkgBill;
      excessOverCap = totalCap > 0 ? Math.max(0, effPkgBill - totalCap) : 0;
      const impAdm = state.actImp;
      const testAdm = Math.round(state.actTest * (typeof state.labPct === 'number' ? state.labPct : 1));
      const opdAdm = Math.round(state.actOpd * (typeof state.opdPct === 'number' ? state.opdPct : 1));
      const medsAdm = state.actMeds;
      nonAdmExtra = (state.actTest - testAdm) + (state.actOpd - opdAdm);

      const ipdAdm = pkgAdm + impAdm + medsAdm;
      if (isEmpPvt) {
        cashlessCovered = Math.min(ipdAdm, cashlessLimit);
        reimbEligible = Math.max(0, ipdAdm - cashlessCovered) + testAdm + opdAdm;
      } else {
        cashlessCovered = 0;
        reimbEligible = ipdAdm + testAdm + opdAdm;
      }
      oop = excessOverCap + nonAdmExtra + state.actInad;
    } else {
      if (isEmpPvt) {
        cashlessCovered = Math.min(totalCap, cashlessLimit);
        reimbEligible = Math.max(0, totalCap - cashlessCovered);
      } else {
        cashlessCovered = 0;
        reimbEligible = totalCap;
      }
      oop = 0;
    }
    const adm = cashlessCovered + reimbEligible;
    const totalShow = totalCap;

    $('wv216LiveCap').textContent = fmt(totalCap);
    $('wv216LiveAdm').textContent = fmt(adm);
    $('wv216LiveOop').textContent = fmt(oop);
    const qc = $('wv216QuickChart');
    if (qc) {
      const cTot = cashlessCovered + reimbEligible + oop;
      if (cTot > 0) {
        const r = 56, circ = 2 * Math.PI * r;
        const pC = (cashlessCovered / cTot) * circ;
        const pR = (reimbEligible / cTot) * circ;
        const pO = (oop / cTot) * circ;
        if (!qc.querySelector('#wv216DonutSvg')) {
          qc.innerHTML = `<div class="wv216-donut-wrap">
            <svg id="wv216DonutSvg" viewBox="0 0 152 152" width="152" height="152" class="wv216-donut-svg" aria-label="Estimate breakdown chart">
              <circle cx="76" cy="76" r="${r}" fill="none" stroke="#f1f5f9" stroke-width="16"/>
              <circle id="wv216ArcC" cx="76" cy="76" r="${r}" fill="none" stroke="#16a34a" stroke-width="16" stroke-dasharray="0 ${circ.toFixed(2)}" stroke-dashoffset="0" transform="rotate(-90 76 76)"/>
              <circle id="wv216ArcR" cx="76" cy="76" r="${r}" fill="none" stroke="#2563eb" stroke-width="16" stroke-dasharray="0 ${circ.toFixed(2)}" stroke-dashoffset="0" transform="rotate(-90 76 76)"/>
              <circle id="wv216ArcO" cx="76" cy="76" r="${r}" fill="none" stroke="#dc2626" stroke-width="16" stroke-dasharray="0 ${circ.toFixed(2)}" stroke-dashoffset="0" transform="rotate(-90 76 76)"/>
              <text x="76" y="70" text-anchor="middle" font-size="10" font-weight="700" fill="#64748b">EST. TOTAL</text>
              <text id="wv216ArcTxt" x="76" y="88" text-anchor="middle" font-size="13" font-weight="900" fill="#0f172a">₹0</text>
            </svg>
            <div class="wv216-donut-legend">
              <div><span class="dot" style="background:#16a34a"></span><span>Cashless</span><strong id="wv216LegC">₹0</strong></div>
              <div><span class="dot" style="background:#2563eb"></span><span>Reimb.</span><strong id="wv216LegR">₹0</strong></div>
              <div><span class="dot" style="background:#dc2626"></span><span>Patient Pay</span><strong id="wv216LegO">₹0</strong></div>
            </div>
          </div>`;
        }
        requestAnimationFrame(() => {
          const ac = qc.querySelector('#wv216ArcC');
          const ar = qc.querySelector('#wv216ArcR');
          const ao = qc.querySelector('#wv216ArcO');
          if (ac) { ac.setAttribute('stroke-dasharray', `${pC.toFixed(2)} ${(circ - pC).toFixed(2)}`); ac.setAttribute('stroke-dashoffset', '0'); }
          if (ar) { ar.setAttribute('stroke-dasharray', `${pR.toFixed(2)} ${(circ - pR).toFixed(2)}`); ar.setAttribute('stroke-dashoffset', `${(-pC).toFixed(2)}`); }
          if (ao) { ao.setAttribute('stroke-dasharray', `${pO.toFixed(2)} ${(circ - pO).toFixed(2)}`); ao.setAttribute('stroke-dashoffset', `${(-(pC + pR)).toFixed(2)}`); }
        });
        const at = qc.querySelector('#wv216ArcTxt'); if (at) at.textContent = fmt(cTot);
        const lc = qc.querySelector('#wv216LegC'); if (lc) lc.textContent = fmt(cashlessCovered);
        const lr = qc.querySelector('#wv216LegR'); if (lr) lr.textContent = fmt(reimbEligible);
        const lo = qc.querySelector('#wv216LegO'); if (lo) lo.textContent = fmt(oop);
      } else {
        qc.innerHTML = '';
      }
    }
    const mn = $('wv216MultiNote');
    if (procs.length >= 2) {
      mn.classList.remove('wv216-hidden');
      mn.textContent = `Auto Multiple Procedure Rule applied: 1st 100% · 2nd 50%${procs.length >= 3 ? ' · 3rd+ 25%' : ''}.`;
    } else {
      mn.classList.add('wv216-hidden');
    }

    // Summary Step 3
    $('wv216SumMeta').textContent = `${h.name_en} (${h.city_classification} · ${Math.round((h.mult || 1) * 100)}%) · ${h.hmode === 'govt' ? s.govt : s.pvt}`;
    $('wv216SumTotal').textContent = fmt(totalShow);
    if ($('wv216SumMult')) $('wv216SumMult').textContent = `(${Math.round((h.mult || 1) * 100)}%)`;
    $('wv216SumAdm').textContent = fmt(cashlessCovered);
    if ($('wv216SumReimb')) $('wv216SumReimb').textContent = fmt(reimbEligible);
    $('wv216SumOop').textContent = fmt(oop);

    const rows = [];
    all.forEach((o) => {
      const qtyTag = o.qty > 1 ? ` × ${o.qty}` : '';
      const pct = Math.round(o.pct * 100);
      let sub = '';
      if (o.item.type === 'Procedure') {
        if (procs.length >= 2) {
          sub = pct >= 100
            ? 'Operation · Main surgery (100%)'
            : `Operation · ${pct}% of ${fmt(o.base)} (multi-surgery rule)`;
        } else {
          sub = 'Operation · Full rate';
        }
      } else if (o.item.type === 'Investigation') {
        sub = 'Test / Scan · Full rate';
      } else if (o.item.type === 'Implant') {
        if (o.item.rate_type === 'nppa') sub = 'Implant · Invoice or NPPA, whichever less';
        else if (o.item.rate_type === 'unlisted') sub = 'Implant · Actual invoice or NPPA, whichever less';
        else if (o.item.rate_type === 'fixed_plus_gst' || o.item.gst_extra) sub = 'Implant · Cap + GST (invoice or cap)';
        else sub = 'Implant · Same rate in all tiers (invoice or cap)';
      }
      const valHtml = o.item.type === 'Implant' ? fmtImpBadgeShort(o.item, o.final) : fmt(o.final);
      rows.push(`<div class="wv216-bd-row" style="align-items:flex-start"><div style="min-width:0;padding-right:10px"><div>${esc(o.item.n)}${esc(qtyTag)}</div>${sub ? `<div style="font-size:11px;color:#64748b;margin-top:2px;font-weight:500">${esc(sub)}</div>` : ''}</div><strong style="white-space:nowrap">${valHtml}</strong></div>`);
    });
    if (procs.length >= 2) {
      rows.push(`<div style="font-size:11px;color:#475569;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:7px 10px;margin:4px 0 2px"><strong>Multiple surgery rule:</strong> 1st surgery 100%, 2nd 50%, 3rd+ 25%. Tests &amp; scans are always 100%.</div>`);
    }
    if (wardCap > 0) rows.push(`<div class="wv216-bd-row"><span>Ward Rent Cap (${state.stayDays}d × ${fmt(s.wardRate)})</span><strong>${fmt(wardCap)}</strong></div>`);
    if (state.billingOn && state.actPkg > 0) rows.push(`<div class="wv216-bd-row" style="color:#475569;border-top:1px dashed #e2e8f0;padding-top:6px"><span>Actual Package Bill Entered</span><strong>${fmt(state.actPkg)}</strong></div>`);
    if (state.billingOn && state.actImp > 0) rows.push(`<div class="wv216-bd-row" style="color:#475569"><span>Actual Implants Bill Entered</span><strong>${fmt(state.actImp)}</strong></div>`);
    if (state.billingOn && excessOverCap > 0) rows.push(`<div class="wv216-bd-row" style="color:#b91c1c"><span>Excess Over WBHS Approved Rate</span><strong>+${fmt(excessOverCap)}</strong></div>`);
    if (state.billingOn && nonAdmExtra > 0) rows.push(`<div class="wv216-bd-row" style="color:#b91c1c"><span>Non-Admissible Lab / OPD Share</span><strong>+${fmt(nonAdmExtra)}</strong></div>`);
    if (docCap > 0) rows.push(`<div class="wv216-bd-row"><span>IPD Doctor's Visit (${state.stayDays}d × ${state.docVisits}/d × ₹350)</span><strong>${fmt(docCap)}</strong></div>`);
    if (state.billingOn && state.actTest > 0) rows.push(`<div class="wv216-bd-row"><span>Tests / Diagnostics (${Math.round((state.labPct ?? 1) * 100)}% admissible)</span><strong>${fmt(Math.round(state.actTest * (state.labPct ?? 1)))}</strong></div>`);
    if (state.billingOn && state.actOpd > 0) rows.push(`<div class="wv216-bd-row"><span>OPD (30+30d) (${Math.round((state.opdPct ?? 1) * 100)}% admissible)</span><strong>${fmt(Math.round(state.actOpd * (state.opdPct ?? 1)))}</strong></div>`);
    if (state.billingOn && state.actMeds > 0) rows.push(`<div class="wv216-bd-row"><span>Meds / Consumables</span><strong>${fmt(state.actMeds)}</strong></div>`);
    if (state.billingOn && state.actInad > 0) rows.push(`<div class="wv216-bd-row" style="color:#b91c1c"><span>Inadmissible Items (Non-Payable)</span><strong>−${fmt(state.actInad)}</strong></div>`);
    if (!rows.length) rows.push(`<div class="wv216-bd-row" style="color:#64748b"><span>No particulars added yet. Go back to Step 2 to add rates or implants.</span><strong>₹0</strong></div>`);
    $('wv216SumBreakdown').innerHTML = rows.join('');
    renderBasketChips();
  }


  // Self-contained, 100% reliable Inadmissible / Non-Payable Bill Calculator
  function openInadCalcModal() {
    let m = $('wbhsV216InadModal');
    if (!m) {
      m = document.createElement('div');
      m.id = 'wbhsV216InadModal';
      m.style.cssText = 'position:fixed;inset:0;z-index:10099;background:rgba(15,23,42,.52);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;padding:14px;';
      m.innerHTML = `
        <div style="background:#fff;border:1px solid #ddd6fe;border-radius:18px;width:100%;max-width:540px;max-height:86vh;display:flex;flex-direction:column;box-shadow:0 20px 50px rgba(15,23,42,.28);overflow:hidden;font-family:Inter,system-ui,sans-serif">
          <div style="padding:14px 18px;border-bottom:1px solid #ede9fe;display:flex;align-items:center;justify-content:space-between;gap:10px">
            <div>
              <div style="font-size:15px;font-weight:800;color:#2e1065">Inadmissible / Non-Payable Bill Calculator</div>
              <div style="font-size:11px;color:#64748b">Enter amounts for items billed to you — auto-fills Inadmissible (₹)</div>
            </div>
            <button type="button" id="wv216InadClose" style="width:32px;height:32px;border-radius:999px;border:0;background:#f1f5f9;font-size:16px;font-weight:800;cursor:pointer;color:#334155">×</button>
          </div>
          <div style="padding:10px 16px;border-bottom:1px solid #f1f5f9">
            <input id="wv216InadSearch" type="text" placeholder="Filter item (e.g. Toiletries, Diapers, Gloves, Diet)…" style="width:100%;min-height:38px;border:1.5px solid #ddd6fe;border-radius:10px;padding:6px 11px;font-size:12.5px;outline:none" />
          </div>
          <div id="wv216InadList" style="flex:1;overflow-y:auto;padding:10px 16px;display:flex;flex-direction:column;gap:7px;background:#faf8ff"></div>
          <div style="padding:12px 16px;border-top:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;gap:10px;background:#fff">
            <div style="font-size:13px;font-weight:800;color:#0f172a">Selected Total: <span id="wv216InadTot" style="color:#6d28d9">₹0</span></div>
            <button type="button" id="wv216InadApply" style="border:0;border-radius:10px;background:linear-gradient(135deg,#6d28d9,#7c3aed);color:#fff;padding:9px 16px;font-size:12.5px;font-weight:800;cursor:pointer">Apply to Estimate</button>
          </div>
        </div>`;
      m.addEventListener('click', (e) => { if (e.target === m) m.style.display = 'none'; });
      document.body.appendChild(m);
      $('wv216InadClose').addEventListener('click', () => { m.style.display = 'none'; });
      $('wv216InadSearch').addEventListener('input', renderInadList);
      $('wv216InadApply').addEventListener('click', () => {
        const tot = Object.values(inadAmounts).reduce((s, v) => s + (Number(v) || 0), 0);
        state.actInad = tot;
        if ($('wv216ActInad')) $('wv216ActInad').value = tot;
        if (!state.billingOn && tot > 0) {
          state.billingOn = true;
          $('wv216BillToggle').checked = true;
          $('wv216BillWrap').classList.remove('wv216-hidden');
        }
        renderCalc();
        m.style.display = 'none';
        toast('Inadmissible total applied: ' + fmt(tot));
      });
    }
    m.style.display = 'flex';
    renderInadList();
  }
  function renderInadList() {
    const q = ($('wv216InadSearch')?.value || '').trim().toLowerCase();
    const list = INAD_ITEMS.filter((it) => !q || it.n.toLowerCase().includes(q) || it.t.toLowerCase().includes(q));
    $('wv216InadList').innerHTML = list.map((it) => {
      const hosp = it.t.startsWith('Hospital');
      return `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:8px 10px">
        <div style="min-width:0;flex:1">
          <div style="font-size:12px;font-weight:700;color:#0f172a;line-height:1.3">${esc(it.n)}</div>
          <span style="display:inline-block;margin-top:3px;font-size:10px;font-weight:700;padding:1px 6px;border-radius:5px;background:${hosp?'#ccfbf1':'#e0e7ff'};color:${hosp?'#0f766e':'#3730a3'}">${esc(it.t)}</span>
        </div>
        <input type="number" min="0" step="50" data-inadid="${it.id}" value="${inadAmounts[it.id] || ''}" placeholder="₹0" style="width:86px;min-height:34px;border:1px solid #cbd5e1;border-radius:8px;padding:4px 7px;text-align:right;font-size:12px;font-weight:700" />
      </div>`;
    }).join('');
    $('wv216InadList').querySelectorAll('[data-inadid]').forEach((inp) => inp.addEventListener('input', (e) => {
      inadAmounts[inp.dataset.inadid] = Math.max(0, Number(e.target.value) || 0);
      const tot = Object.values(inadAmounts).reduce((s, v) => s + (Number(v) || 0), 0);
      $('wv216InadTot').textContent = fmt(tot);
    }));
    const tot = Object.values(inadAmounts).reduce((s, v) => s + (Number(v) || 0), 0);
    $('wv216InadTot').textContent = fmt(tot);
  }

  function shareEstimate() {
    const h = state.selectedHosp;
    const hTxt = h ? `${h.name_en} (${h.city_classification})` : 'Not selected (Tier-I base)';
    const txt = `WBHS Care Rate Estimate\nHospital: ${hTxt}\nTotal: ${$('wv216SumTotal').textContent}\nWBHS Covers: ${$('wv216SumAdm').textContent}\nEst. OOP: ${$('wv216SumOop').textContent}\nCheck more: https://www.myhealthmentor.in/wbhs-rates/`;
    if (navigator.share) navigator.share({ title: 'WBHS Rate Estimate', text: txt }).catch(() => copyText(txt, 'Estimate copied'));
    else copyText(txt, 'Estimate copied to clipboard');
  }

  function resetAll() {
    state.basket = []; state.billingOn = false; $('wv216BillToggle').checked = false;
    $('wv216BillWrap').classList.add('wv216-hidden');
    state.actPkg = state.actImp = state.actTest = state.actMeds = state.actOpd = state.actInad = 0;
    ['wv216ActPkg', 'wv216ActImp', 'wv216ActTest', 'wv216ActMeds', 'wv216ActOpd', 'wv216ActInad'].forEach((id) => { $(id).value = 0; });
    goStep(1); renderRates(); toast('Estimator reset');
  }

  // Claim Assistant Drawer
  function openClaimDrawer() {
    const h = state.selectedHosp;
    $('wv216ClaimCtx').textContent = h ? `${h.name_en} · ${h.city_classification} (${Math.round((h.mult || 1) * 100)}%)` : 'No hospital selected';
    $('wbhsV216ClaimDrawer').classList.remove('wv216-hidden');
    renderClaimList();
  }
  function closeClaimDrawer() { $('wbhsV216ClaimDrawer')?.classList.add('wv216-hidden'); }

  function renderClaimList() {
    const items = (CLAIM_ITEMS[state.ccat] && CLAIM_ITEMS[state.ccat][state.cmode]) || [];
    const listEl = $('wv216CsList');
    let yes = 0, no = 0;
    items.forEach((it) => { if (state.csAnswers[it.id] === 'Y') yes++; if (state.csAnswers[it.id] === 'N') no++; });
    const checked = yes + no;
    const pct = items.length ? Math.round((checked / items.length) * 100) : 0;

    $('wv216CsStats').innerHTML = `
      <span class="wv216-sp wv216-sp-tot">Checked: ${checked}/${items.length} (${pct}%)</span>
      <span class="wv216-sp wv216-sp-ok">YES: ${yes}</span>
      <span class="wv216-sp wv216-sp-no">NO: ${no}</span>
    `;
    $('wv216CsBar').style.width = pct + '%';

    listEl.innerHTML = items.map((it, idx) => {
      const ans = state.csAnswers[it.id] || '';
      const rem = state.csRemarks[it.id] || '';
      const badge = it.mand
        ? `<span class="wv216-badge-mand">Mandatory</span>`
        : `<span class="wv216-badge-cond">Conditional</span>${it.cond ? `<span class="wv216-cs-hint">${esc(it.cond)}</span>` : ''}`;
      const dlHtml = it.dl
        ? (it.dl.href
          ? `<a class="wv216-dl-btn" href="${esc(it.dl.href)}"><i class="fa-solid fa-download"></i> ${esc(it.dl.label)}</a>`
          : `<button type="button" class="wv216-dl-btn" data-act="${esc(it.dl.action)}"><i class="fa-solid fa-arrow-up-right-from-square"></i> ${esc(it.dl.label)}</button>`)
        : '';
      const noBox = ans === 'N' ? `
        <div class="wv216-no-box">
          <div class="wv216-no-top">
            <div class="wv216-no-action">⚠ <strong>Action:</strong> ${esc(it.act)}</div>
            ${dlHtml}
          </div>
          <div class="wv216-rem-lbl">Remarks / discrepancy details (optional for quick check)</div>
          <input type="text" class="wv216-rem-inp" data-remid="${esc(it.id)}" value="${esc(rem)}" placeholder="Add remark / discrepancy details…" />
        </div>
      ` : '';
      return `
        <div class="wv216-cs-item ${ans === 'Y' ? 'is-yes' : ans === 'N' ? 'is-no' : ''}">
          <div class="wv216-cs-row">
            <div class="wv216-cs-text">
              <div class="wv216-cs-q">${idx + 1}. ${esc(it.q)}</div>
              <div class="wv216-cs-badges">${badge}</div>
            </div>
            <div class="wv216-yn-group">
              <button type="button" class="wv216-yn-btn wv216-yn-yes ${ans === 'Y' ? 'active' : ''}" data-yn="${esc(it.id)}:Y">YES</button>
              <button type="button" class="wv216-yn-btn wv216-yn-no ${ans === 'N' ? 'active' : ''}" data-yn="${esc(it.id)}:N">NO</button>
            </div>
          </div>
          ${noBox}
        </div>
      `;
    }).join('');

    listEl.querySelectorAll('[data-yn]').forEach((btn) => btn.addEventListener('click', () => {
      const [id, val] = btn.dataset.yn.split(':');
      state.csAnswers[id] = state.csAnswers[id] === val ? '' : val;
      renderClaimList();
    }));
    listEl.querySelectorAll('[data-remid]').forEach((inp) => inp.addEventListener('input', (e) => {
      state.csRemarks[inp.dataset.remid] = e.target.value;
    }));
    listEl.querySelectorAll('[data-act]').forEach((btn) => btn.addEventListener('click', () => {
      const a = btn.dataset.act;
      closeClaimDrawer();
      if (a === 'hospitals' && typeof window.showPage === 'function') window.showPage('hospitals');
      else if (a === 'hooddo' && typeof window.showPage === 'function') window.showPage('hooddo');
      else if (a === 'inad') { const b = $('openInadQuickBtn'); if (b) b.click(); }
    }));
  }

  function buildDeficiencyText() {
    const items = (CLAIM_ITEMS[state.ccat] && CLAIM_ITEMS[state.ccat][state.cmode]) || [];
    const defs = items.filter((it) => state.csAnswers[it.id] === 'N');
    const h = state.selectedHosp;
    let out = `WBHS Care — Claim Assistant Checklist (${state.cmode === 'employee' ? 'Employee / Clerk Mode' : 'Beneficiary Mode'})\nCategory: ${state.ccat.toUpperCase()}\nHospital: ${h ? h.name_en : 'Not selected'}\n\n`;
    if (!defs.length) return out + 'No deficiencies marked (all checked items OK).';
    out += `Deficiencies (${defs.length}):\n`;
    defs.forEach((d, i) => {
      const rem = state.csRemarks[d.id] ? `\n   Remark: ${state.csRemarks[d.id]}` : '';
      out += `${i + 1}. ${d.q}\n   Action: ${d.act}${rem}\n`;
    });
    return out;
  }

  function handlePrintSlip() {
    const loggedIn = Boolean(window.__atyLastSession && window.__atyLastSession.user);
    if (!loggedIn) {
      toast('Please sign in to print the official deficiency slip');
      if (typeof window.wbhsOpenAuthModal === 'function') window.wbhsOpenAuthModal();
      else openModal('Login Required', '', '<p>Please sign in to your WBHS Care account to print the Claim Assistant Deficiency Slip.</p>');
      return;
    }
    const w = window.open('', '_blank');
    if (!w) { window.print(); return; }
    w.document.write(`<pre style="font-family:system-ui,sans-serif;white-space:pre-wrap;padding:24px;line-height:1.6">${esc(buildDeficiencyText())}</pre>`);
    w.document.close(); w.print();
  }

  function copyText(txt, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(() => toast(okMsg)).catch(() => fallbackCopy(txt, okMsg));
    } else fallbackCopy(txt, okMsg);
  }
  function fallbackCopy(txt, okMsg) {
    const ta = document.createElement('textarea');
    ta.value = txt; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast(okMsg); } catch (_) {}
    document.body.removeChild(ta);
  }

  function renderAll() {
    renderSlabs(); renderHospitals(); renderBenefits(); renderContext(); renderRates(); renderCalc();
  }

  function selectHospitalFromExternal(rawHosp) {
    if (!rawHosp) return false;
    const code = String(rawHosp.hco_code || '').trim().toLowerCase();
    const nm = String(rawHosp.name_en || rawHosp.name || '').trim().toLowerCase();
    let picked = null;
    if (code && state.hospitals.length) {
      picked = state.hospitals.find((x) => String(x.hco_code || '').trim().toLowerCase() === code) || null;
    }
    if (!picked && nm && state.hospitals.length) {
      picked = state.hospitals.find((x) => String(x.name_en || '').trim().toLowerCase() === nm) || null;
    }
    if (!picked && nm && state.hospitals.length) {
      picked = state.hospitals.find((x) => String(x.name_en || '').toLowerCase().includes(nm)) || null;
    }
    if (!picked) {
      if (!state.hospitalsLoaded) window.__wbhsPendingPreselectHosp = rawHosp;
      picked = normalizeHosp(rawHosp, 'EXT_' + (code || Date.now()));
    }
    state.hmode = picked.hmode || 'empanelled';
    const root = $('wbhsV216Root');
    if (root) {
      root.querySelectorAll('[data-hmode]').forEach((x) => x.classList.toggle('active', x.dataset.hmode === state.hmode));
    }
    state.selectedHosp = picked;
    state.hospQuery = '';
    const inp = $('wv216HospSearch');
    if (inp) inp.value = '';
    $('wv216ClearHosp')?.classList.add('wv216-hidden');
    state.step = 1;
    window.__wbhsEstCurrentStep = 1;
    $('wv216Step1')?.classList.remove('wv216-hidden');
    $('wv216Step2')?.classList.add('wv216-hidden');
    $('wv216Step3')?.classList.add('wv216-hidden');
    $('wbhsV216Root')?.querySelectorAll('.wv216-step-btn').forEach((b) => {
      const s = Number(b.dataset.step);
      b.classList.toggle('active', s === 1);
      b.classList.toggle('done', false);
      const numEl = b.querySelector('.wv216-step-num');
      if (numEl) numEl.textContent = String(s);
    });
    renderHospitals();
    renderBenefits();
    renderRates();
    renderCalc();
    window.__wbhsPendingPreselectHosp = null;
    return true;
  }
  window.wbhsV216SelectHospital = selectHospitalFromExternal;

  function init() {
    if (!$('ratesPage')) return;
    mountUI();
    renderAll();
    loadLiveData();
    // Watch active class on #ratesPage so FAB hides on other pages
    const obs = new MutationObserver(syncFabVisibility);
    obs.observe($('ratesPage'), { attributes: true, attributeFilter: ['class', 'style'] });
  }


  // Master EN / বাংলা toggle sync
  function getSiteLang() {
    const lbl = document.getElementById('langLabel');
    if (lbl && /en/i.test(lbl.textContent || '') && !/বা/.test(lbl.textContent || '')) {
      return document.body.classList.contains('lang-bn') ? 'bn' : 'en';
    }
    const activeBtn = document.querySelector('#wbhsGlobalLangWrap .wbhs-gr-lang-btn.active');
    if (activeBtn && /bn|বা/i.test(activeBtn.textContent || activeBtn.dataset.lang || '')) return 'bn';
    return 'en';
  }
  function applyLangLabels() {
    const bn = getSiteLang() === 'bn';
    const ht = document.querySelector('.wv216-hero-title');
    if (ht) ht.textContent = bn ? 'অনুমোদিত রেট এস্টিমেটর' : 'Approved Rate Estimator';
    const hs = document.querySelector('.wv216-hero-sub');
    if (hs) hs.textContent = bn ? '৩টি সহজ ধাপে বেড এনটাইটেলমেন্ট, হাসপাতালের সুবিধা ও সরকারি WBHS রেট দেখুন।' : 'Check bed entitlement, hospital benefits & official WBHS approved rates in 3 easy steps.';
    const labels = bn ? ['পে ও হাসপাতাল', 'অনুমোদিত রেট', 'সারসংক্ষেপ'] : ['Pay & Hospital', 'Approved Rates', 'Summary'];
    document.querySelectorAll('#wbhsV216Root .wv216-step-label').forEach((el, i) => { if (labels[i]) el.textContent = labels[i]; });
    const dt = document.querySelector('#wbhsV216ClaimDrawer .wv216-drawer-title');
    if (dt) dt.textContent = bn ? 'ক্লেম অ্যাসিস্ট্যান্ট' : 'Claim Assistant';
  }
  document.addEventListener('click', (e) => {
    if (e.target && e.target.closest && e.target.closest('#wbhsGlobalLangWrap, #langToggleBtn')) {
      setTimeout(applyLangLabels, 80);
    }
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
