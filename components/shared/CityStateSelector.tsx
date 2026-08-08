/**
 * CityStateSelector
 * Reusable component: City text input + State/UT dropdown with auto-fill.
 *
 * Usage:
 *   <CityStateSelector
 *     city={formData.city}
 *     state={formData.state}
 *     onCityChange={(val) => setFormData(prev => ({ ...prev, city: val }))}
 *     onStateChange={(val) => setFormData(prev => ({ ...prev, state: val }))}
 *   />
 *
 * Behaviour:
 *   • City input is always UPPERCASE.
 *   • Typing a recognised city name auto-selects the matching State/UT in the dropdown.
 *   • The State dropdown remains fully user-editable; manual selection clears the auto-fill badge.
 *   • If the city is not in the lookup map the state dropdown stays on its current value.
 */

import React, { useState } from 'react';
import { resolveCityStateChange } from './cityStateLogic.js';

// ─── India: City / District → State / UT ─────────────────────────────────────
// Keys are UPPERCASE — lookup is always case-insensitive.
export const CITY_TO_STATE: Record<string, string> = {
  // ── Andhra Pradesh ────────────────────────────────────────────────────────
  "VISAKHAPATNAM": "ANDHRA PRADESH", "VIJAYAWADA": "ANDHRA PRADESH",
  "GUNTUR": "ANDHRA PRADESH", "NELLORE": "ANDHRA PRADESH",
  "KURNOOL": "ANDHRA PRADESH", "RAJAHMUNDRY": "ANDHRA PRADESH",
  "TIRUPATI": "ANDHRA PRADESH", "KAKINADA": "ANDHRA PRADESH",
  "ANANTAPUR": "ANDHRA PRADESH", "VIZIANAGARAM": "ANDHRA PRADESH",
  "ELURU": "ANDHRA PRADESH", "ONGOLE": "ANDHRA PRADESH",
  "KADAPA": "ANDHRA PRADESH", "CHITTOOR": "ANDHRA PRADESH",
  "SRIKAKULAM": "ANDHRA PRADESH", "AMARAVATI": "ANDHRA PRADESH",
  // ── Arunachal Pradesh ─────────────────────────────────────────────────────
  "ITANAGAR": "ARUNACHAL PRADESH", "NAHARLAGUN": "ARUNACHAL PRADESH",
  "PASIGHAT": "ARUNACHAL PRADESH", "TAWANG": "ARUNACHAL PRADESH",
  // ── Assam ─────────────────────────────────────────────────────────────────
  "GUWAHATI": "ASSAM", "DISPUR": "ASSAM", "SILCHAR": "ASSAM",
  "DIBRUGARH": "ASSAM", "JORHAT": "ASSAM", "TEZPUR": "ASSAM",
  "NAGAON": "ASSAM", "TINSUKIA": "ASSAM", "BONGAIGAON": "ASSAM",
  "DHUBRI": "ASSAM", "KARIMGANJ": "ASSAM",
  // ── Bihar ─────────────────────────────────────────────────────────────────
  "PATNA": "BIHAR", "GAYA": "BIHAR", "BHAGALPUR": "BIHAR",
  "MUZAFFARPUR": "BIHAR", "DARBHANGA": "BIHAR", "PURNIA": "BIHAR",
  "ARRAH": "BIHAR", "BEGUSARAI": "BIHAR", "KATIHAR": "BIHAR",
  "MUNGER": "BIHAR", "CHHAPRA": "BIHAR", "SAHARSA": "BIHAR",
  "SASARAM": "BIHAR", "HAJIPUR": "BIHAR", "BIHAR SHARIF": "BIHAR",
  "SIWAN": "BIHAR", "NALANDA": "BIHAR", "MOTIHARI": "BIHAR",
  // ── Chhattisgarh ──────────────────────────────────────────────────────────
  "RAIPUR": "CHHATTISGARH", "BHILAI": "CHHATTISGARH",
  "DURG": "CHHATTISGARH", "KORBA": "CHHATTISGARH",
  "RAIGARH": "CHHATTISGARH", "JAGDALPUR": "CHHATTISGARH",
  "AMBIKAPUR": "CHHATTISGARH", "RAJNANDGAON": "CHHATTISGARH",
  // ── Goa ───────────────────────────────────────────────────────────────────
  "PANAJI": "GOA", "MARGAO": "GOA", "VASCO DA GAMA": "GOA",
  "MAPUSA": "GOA", "PONDA": "GOA",
  // ── Gujarat ───────────────────────────────────────────────────────────────
  "AHMEDABAD": "GUJARAT", "SURAT": "GUJARAT", "VADODARA": "GUJARAT",
  "RAJKOT": "GUJARAT", "BHAVNAGAR": "GUJARAT", "JAMNAGAR": "GUJARAT",
  "JUNAGADH": "GUJARAT", "GANDHINAGAR": "GUJARAT", "ANAND": "GUJARAT",
  "NADIAD": "GUJARAT", "MORBI": "GUJARAT", "MEHSANA": "GUJARAT",
  "BHARUCH": "GUJARAT", "NAVSARI": "GUJARAT", "SURENDRANAGAR": "GUJARAT",
  "AMRELI": "GUJARAT", "PORBANDAR": "GUJARAT", "VALSAD": "GUJARAT",
  "GANDHIDHAM": "GUJARAT", "BHUJ": "GUJARAT",
  // ── Haryana ───────────────────────────────────────────────────────────────
  "FARIDABAD": "HARYANA", "GURGAON": "HARYANA", "GURUGRAM": "HARYANA",
  "PANIPAT": "HARYANA", "AMBALA": "HARYANA", "YAMUNANAGAR": "HARYANA",
  "ROHTAK": "HARYANA", "HISAR": "HARYANA", "KARNAL": "HARYANA",
  "SONIPAT": "HARYANA", "BHIWANI": "HARYANA", "SIRSA": "HARYANA",
  "BAHADURGARH": "HARYANA", "PANCHKULA": "HARYANA", "REWARI": "HARYANA",
  // ── Himachal Pradesh ──────────────────────────────────────────────────────
  "SHIMLA": "HIMACHAL PRADESH", "DHARAMSHALA": "HIMACHAL PRADESH",
  "SOLAN": "HIMACHAL PRADESH", "MANDI": "HIMACHAL PRADESH",
  "KULLU": "HIMACHAL PRADESH", "MANALI": "HIMACHAL PRADESH",
  "PALAMPUR": "HIMACHAL PRADESH", "HAMIRPUR": "HIMACHAL PRADESH",
  "UNA": "HIMACHAL PRADESH",
  // ── Jharkhand ─────────────────────────────────────────────────────────────
  "RANCHI": "JHARKHAND", "JAMSHEDPUR": "JHARKHAND", "DHANBAD": "JHARKHAND",
  "BOKARO": "JHARKHAND", "DEOGHAR": "JHARKHAND", "HAZARIBAGH": "JHARKHAND",
  "GIRIDIH": "JHARKHAND", "RAMGARH": "JHARKHAND", "DUMKA": "JHARKHAND",
  // ── Karnataka ─────────────────────────────────────────────────────────────
  "BENGALURU": "KARNATAKA", "BANGALORE": "KARNATAKA",
  "MYSURU": "KARNATAKA", "MYSORE": "KARNATAKA",
  "HUBLI": "KARNATAKA", "DHARWAD": "KARNATAKA",
  "MANGALURU": "KARNATAKA", "MANGALORE": "KARNATAKA",
  "BELAGAVI": "KARNATAKA", "BELGAUM": "KARNATAKA",
  "DAVANAGERE": "KARNATAKA", "BALLARI": "KARNATAKA", "BELLARY": "KARNATAKA",
  "VIJAYAPURA": "KARNATAKA", "BIJAPUR": "KARNATAKA",
  "SHIVAMOGGA": "KARNATAKA", "TUMKUR": "KARNATAKA",
  "KALABURAGI": "KARNATAKA", "GULBARGA": "KARNATAKA",
  "RAICHUR": "KARNATAKA", "BIDAR": "KARNATAKA",
  "HASSAN": "KARNATAKA", "SHIMOGA": "KARNATAKA", "UDUPI": "KARNATAKA",
  "HOSPET": "KARNATAKA", "GADAG": "KARNATAKA",
  "CHIKKAMAGALURU": "KARNATAKA",
  // ── Kerala ────────────────────────────────────────────────────────────────
  "THIRUVANANTHAPURAM": "KERALA", "TRIVANDRUM": "KERALA",
  "KOCHI": "KERALA", "COCHIN": "KERALA",
  "KOZHIKODE": "KERALA", "CALICUT": "KERALA",
  "THRISSUR": "KERALA", "KOLLAM": "KERALA", "PALAKKAD": "KERALA",
  "ALAPPUZHA": "KERALA", "ALLEPPEY": "KERALA",
  "MALAPPURAM": "KERALA", "KANNUR": "KERALA", "KOTTAYAM": "KERALA",
  "KASARAGOD": "KERALA", "IDUKKI": "KERALA",
  "PATHANAMTHITTA": "KERALA", "WAYANAD": "KERALA", "ERNAKULAM": "KERALA",
  // ── Madhya Pradesh ────────────────────────────────────────────────────────
  "BHOPAL": "MADHYA PRADESH", "INDORE": "MADHYA PRADESH",
  "JABALPUR": "MADHYA PRADESH", "GWALIOR": "MADHYA PRADESH",
  "UJJAIN": "MADHYA PRADESH", "SAGAR": "MADHYA PRADESH",
  "DEWAS": "MADHYA PRADESH", "SATNA": "MADHYA PRADESH",
  "RATLAM": "MADHYA PRADESH", "REWA": "MADHYA PRADESH",
  "SINGRAULI": "MADHYA PRADESH", "BURHANPUR": "MADHYA PRADESH",
  "KHANDWA": "MADHYA PRADESH", "BHIND": "MADHYA PRADESH",
  "CHHINDWARA": "MADHYA PRADESH", "MORENA": "MADHYA PRADESH",
  "SHIVPURI": "MADHYA PRADESH", "VIDISHA": "MADHYA PRADESH",
  "DAMOH": "MADHYA PRADESH", "MANDSAUR": "MADHYA PRADESH",
  "NEEMUCH": "MADHYA PRADESH", "HOSHANGABAD": "MADHYA PRADESH",
  "ITARSI": "MADHYA PRADESH", "SEONI": "MADHYA PRADESH",
  "BALAGHAT": "MADHYA PRADESH", "TIKAMGARH": "MADHYA PRADESH",
  // ── Maharashtra ───────────────────────────────────────────────────────────
  "MUMBAI": "MAHARASHTRA", "PUNE": "MAHARASHTRA", "NAGPUR": "MAHARASHTRA",
  "NASHIK": "MAHARASHTRA", "AURANGABAD": "MAHARASHTRA",
  "SOLAPUR": "MAHARASHTRA", "THANE": "MAHARASHTRA",
  "KOLHAPUR": "MAHARASHTRA", "AMRAVATI": "MAHARASHTRA",
  "NANDED": "MAHARASHTRA", "SANGLI": "MAHARASHTRA",
  "MALEGAON": "MAHARASHTRA", "JALGAON": "MAHARASHTRA",
  "AKOLA": "MAHARASHTRA", "LATUR": "MAHARASHTRA",
  "DHULE": "MAHARASHTRA", "AHMEDNAGAR": "MAHARASHTRA",
  "CHANDRAPUR": "MAHARASHTRA", "PARBHANI": "MAHARASHTRA",
  "ICHALKARANJI": "MAHARASHTRA", "JALNA": "MAHARASHTRA",
  "BHIWANDI": "MAHARASHTRA", "PANVEL": "MAHARASHTRA",
  "NAVI MUMBAI": "MAHARASHTRA", "ULHASNAGAR": "MAHARASHTRA",
  "VASAI": "MAHARASHTRA", "SATARA": "MAHARASHTRA",
  "RATNAGIRI": "MAHARASHTRA", "OSMANABAD": "MAHARASHTRA",
  // ── Manipur ───────────────────────────────────────────────────────────────
  "IMPHAL": "MANIPUR", "THOUBAL": "MANIPUR", "BISHNUPUR": "MANIPUR",
  // ── Meghalaya ─────────────────────────────────────────────────────────────
  "SHILLONG": "MEGHALAYA", "TURA": "MEGHALAYA", "JOWAI": "MEGHALAYA",
  // ── Mizoram ───────────────────────────────────────────────────────────────
  "AIZAWL": "MIZORAM", "LUNGLEI": "MIZORAM",
  // ── Nagaland ──────────────────────────────────────────────────────────────
  "KOHIMA": "NAGALAND", "DIMAPUR": "NAGALAND", "MOKOKCHUNG": "NAGALAND",
  // ── Odisha ────────────────────────────────────────────────────────────────
  "BHUBANESWAR": "ODISHA", "CUTTACK": "ODISHA", "ROURKELA": "ODISHA",
  "BRAHMAPUR": "ODISHA", "BERHAMPUR": "ODISHA", "SAMBALPUR": "ODISHA",
  "PURI": "ODISHA", "BALASORE": "ODISHA", "BHADRAK": "ODISHA",
  "BARIPADA": "ODISHA", "JHARSUGUDA": "ODISHA", "JEYPORE": "ODISHA",
  "KENDUJHAR": "ODISHA", "ANGUL": "ODISHA", "PARADIP": "ODISHA",
  // ── Punjab ────────────────────────────────────────────────────────────────
  "LUDHIANA": "PUNJAB", "AMRITSAR": "PUNJAB", "JALANDHAR": "PUNJAB",
  "PATIALA": "PUNJAB", "BATHINDA": "PUNJAB", "MOHALI": "PUNJAB",
  "FIROZPUR": "PUNJAB", "HOSHIARPUR": "PUNJAB", "GURDASPUR": "PUNJAB",
  "PATHANKOT": "PUNJAB", "MOGA": "PUNJAB", "SANGRUR": "PUNJAB",
  "ROPAR": "PUNJAB", "RUPNAGAR": "PUNJAB", "KAPURTHALA": "PUNJAB",
  // ── Rajasthan ─────────────────────────────────────────────────────────────
  "JAIPUR": "RAJASTHAN", "JODHPUR": "RAJASTHAN", "KOTA": "RAJASTHAN",
  "BIKANER": "RAJASTHAN", "AJMER": "RAJASTHAN", "UDAIPUR": "RAJASTHAN",
  "BHILWARA": "RAJASTHAN", "ALWAR": "RAJASTHAN", "BHARATPUR": "RAJASTHAN",
  "SIKAR": "RAJASTHAN", "PALI": "RAJASTHAN",
  "SRIGANGANAGAR": "RAJASTHAN", "HANUMANGARH": "RAJASTHAN",
  "JHUNJHUNU": "RAJASTHAN", "CHURU": "RAJASTHAN", "TONK": "RAJASTHAN",
  "BUNDI": "RAJASTHAN", "CHITTORGARH": "RAJASTHAN",
  "BARMER": "RAJASTHAN", "JAISALMER": "RAJASTHAN",
  "NAGAUR": "RAJASTHAN", "BANSWARA": "RAJASTHAN",
  "DUNGARPUR": "RAJASTHAN", "DAUSA": "RAJASTHAN",
  // ── Sikkim ────────────────────────────────────────────────────────────────
  "GANGTOK": "SIKKIM", "NAMCHI": "SIKKIM",
  // ── Tamil Nadu ────────────────────────────────────────────────────────────
  "CHENNAI": "TAMIL NADU", "COIMBATORE": "TAMIL NADU",
  "MADURAI": "TAMIL NADU", "TIRUCHIRAPPALLI": "TAMIL NADU",
  "TRICHY": "TAMIL NADU", "SALEM": "TAMIL NADU",
  "TIRUNELVELI": "TAMIL NADU", "VELLORE": "TAMIL NADU",
  "ERODE": "TAMIL NADU", "THOOTHUKUDI": "TAMIL NADU",
  "TUTICORIN": "TAMIL NADU", "TIRUPUR": "TAMIL NADU",
  "DINDIGUL": "TAMIL NADU", "THANJAVUR": "TAMIL NADU",
  "RANIPET": "TAMIL NADU", "SIVAKASI": "TAMIL NADU",
  "KARUR": "TAMIL NADU", "OOTY": "TAMIL NADU",
  "UDHAGAMANDALAM": "TAMIL NADU", "HOSUR": "TAMIL NADU",
  "NAGERCOIL": "TAMIL NADU", "KANCHIPURAM": "TAMIL NADU",
  "KUMBAKONAM": "TAMIL NADU", "PUDUKKOTTAI": "TAMIL NADU",
  "RAJAPALAYAM": "TAMIL NADU", "VIRUDHUNAGAR": "TAMIL NADU",
  "NAMAKKAL": "TAMIL NADU", "CUDDALORE": "TAMIL NADU",
  "KRISHNAGIRI": "TAMIL NADU", "VILLUPURAM": "TAMIL NADU",
  // ── Telangana ─────────────────────────────────────────────────────────────
  "HYDERABAD": "TELANGANA", "WARANGAL": "TELANGANA",
  "NIZAMABAD": "TELANGANA", "KARIMNAGAR": "TELANGANA",
  "RAMAGUNDAM": "TELANGANA", "KHAMMAM": "TELANGANA",
  "MAHBUBNAGAR": "TELANGANA", "NALGONDA": "TELANGANA",
  "ADILABAD": "TELANGANA", "SURYAPET": "TELANGANA",
  "MIRYALAGUDA": "TELANGANA", "SIDDIPET": "TELANGANA",
  "SECUNDERABAD": "TELANGANA",
  // ── Tripura ───────────────────────────────────────────────────────────────
  "AGARTALA": "TRIPURA",
  // ── Uttar Pradesh ─────────────────────────────────────────────────────────
  "LUCKNOW": "UTTAR PRADESH", "KANPUR": "UTTAR PRADESH",
  "AGRA": "UTTAR PRADESH", "VARANASI": "UTTAR PRADESH",
  "MEERUT": "UTTAR PRADESH", "PRAYAGRAJ": "UTTAR PRADESH",
  "ALLAHABAD": "UTTAR PRADESH", "GHAZIABAD": "UTTAR PRADESH",
  "NOIDA": "UTTAR PRADESH", "BAREILLY": "UTTAR PRADESH",
  "MORADABAD": "UTTAR PRADESH", "ALIGARH": "UTTAR PRADESH",
  "GORAKHPUR": "UTTAR PRADESH", "SAHARANPUR": "UTTAR PRADESH",
  "FIROZABAD": "UTTAR PRADESH", "LONI": "UTTAR PRADESH",
  "JHANSI": "UTTAR PRADESH", "MUZAFFARNAGAR": "UTTAR PRADESH",
  "MATHURA": "UTTAR PRADESH", "RAMPUR": "UTTAR PRADESH",
  "SHAHJAHANPUR": "UTTAR PRADESH", "FARRUKHABAD": "UTTAR PRADESH",
  "HAPUR": "UTTAR PRADESH", "ETAWAH": "UTTAR PRADESH",
  "MIRZAPUR": "UTTAR PRADESH", "BULANDSHAHR": "UTTAR PRADESH",
  "SAMBHAL": "UTTAR PRADESH", "AMROHA": "UTTAR PRADESH",
  "HARDOI": "UTTAR PRADESH", "FATEHPUR": "UTTAR PRADESH",
  "RAEBARELI": "UTTAR PRADESH", "AYODHYA": "UTTAR PRADESH",
  "FAIZABAD": "UTTAR PRADESH", "SITAPUR": "UTTAR PRADESH",
  "BAHRAICH": "UTTAR PRADESH", "UNNAO": "UTTAR PRADESH",
  "JAUNPUR": "UTTAR PRADESH", "GONDA": "UTTAR PRADESH",
  "BANDA": "UTTAR PRADESH", "MAINPURI": "UTTAR PRADESH",
  "SULTANPUR": "UTTAR PRADESH", "DEORIA": "UTTAR PRADESH",
  "AZAMGARH": "UTTAR PRADESH", "BIJNOR": "UTTAR PRADESH",
  "BALLIA": "UTTAR PRADESH",
  // ── Uttarakhand ───────────────────────────────────────────────────────────
  "DEHRADUN": "UTTARAKHAND", "HARIDWAR": "UTTARAKHAND",
  "ROORKEE": "UTTARAKHAND", "HALDWANI": "UTTARAKHAND",
  "RUDRAPUR": "UTTARAKHAND", "KASHIPUR": "UTTARAKHAND",
  "RISHIKESH": "UTTARAKHAND", "NAINITAL": "UTTARAKHAND",
  "PITHORAGARH": "UTTARAKHAND", "MUSSOORIE": "UTTARAKHAND",
  // ── West Bengal ───────────────────────────────────────────────────────────
  "KOLKATA": "WEST BENGAL", "CALCUTTA": "WEST BENGAL",
  "ASANSOL": "WEST BENGAL", "SILIGURI": "WEST BENGAL",
  "DURGAPUR": "WEST BENGAL", "BARDHAMAN": "WEST BENGAL",
  "BURDWAN": "WEST BENGAL", "MALDAH": "WEST BENGAL",
  "MALDA": "WEST BENGAL", "BARASAT": "WEST BENGAL",
  "KHARAGPUR": "WEST BENGAL", "HALDIA": "WEST BENGAL",
  "HOWRAH": "WEST BENGAL", "KRISHNANAGAR": "WEST BENGAL",
  "BANKURA": "WEST BENGAL", "RAIGANJ": "WEST BENGAL",
  "JALPAIGURI": "WEST BENGAL", "COOCH BEHAR": "WEST BENGAL",
  "PURULIA": "WEST BENGAL", "BAHARAMPUR": "WEST BENGAL",
  // ── Union Territories ─────────────────────────────────────────────────────
  "NEW DELHI": "DELHI", "DELHI": "DELHI", "DWARKA": "DELHI",
  "ROHINI": "DELHI", "SAKET": "DELHI", "JANAKPURI": "DELHI",
  "CHANDIGARH": "CHANDIGARH",
  "SRINAGAR": "JAMMU & KASHMIR", "JAMMU": "JAMMU & KASHMIR",
  "ANANTNAG": "JAMMU & KASHMIR", "BARAMULLA": "JAMMU & KASHMIR",
  "LEH": "LADAKH", "KARGIL": "LADAKH",
  "PUDUCHERRY": "PUDUCHERRY", "PONDICHERRY": "PUDUCHERRY",
  "KARAIKAL": "PUDUCHERRY",
  "PORT BLAIR": "ANDAMAN & NICOBAR ISLANDS",
  "KAVARATTI": "LAKSHADWEEP",
  "DAMAN": "DADRA & NAGAR HAVELI AND DAMAN & DIU",
  "SILVASSA": "DADRA & NAGAR HAVELI AND DAMAN & DIU",
};

// All 28 states + 8 UTs — alphabetical order
export const INDIA_STATES: string[] = [
  "ANDAMAN & NICOBAR ISLANDS",
  "ANDHRA PRADESH",
  "ARUNACHAL PRADESH",
  "ASSAM",
  "BIHAR",
  "CHANDIGARH",
  "CHHATTISGARH",
  "DADRA & NAGAR HAVELI AND DAMAN & DIU",
  "DELHI",
  "GOA",
  "GUJARAT",
  "HARYANA",
  "HIMACHAL PRADESH",
  "JAMMU & KASHMIR",
  "JHARKHAND",
  "KARNATAKA",
  "KERALA",
  "LADAKH",
  "LAKSHADWEEP",
  "MADHYA PRADESH",
  "MAHARASHTRA",
  "MANIPUR",
  "MEGHALAYA",
  "MIZORAM",
  "NAGALAND",
  "ODISHA",
  "PUDUCHERRY",
  "PUNJAB",
  "RAJASTHAN",
  "SIKKIM",
  "TAMIL NADU",
  "TELANGANA",
  "TRIPURA",
  "UTTAR PRADESH",
  "UTTARAKHAND",
  "WEST BENGAL",
];

/** Lookup state by city name (case-insensitive). Returns '' if not found. */
export function lookupState(city: string): string {
  return CITY_TO_STATE[city.trim().toUpperCase()] ?? '';
}

// ─── Component ────────────────────────────────────────────────────────────────

interface CityStateSelectorProps {
  /** Current city value (controlled) */
  city: string;
  /** Current state value (controlled) */
  state: string;
  /** Called with uppercased city value on every change */
  onCityChange: (val: string) => void;
  /** Called with selected state value on every change */
  onStateChange: (val: string) => void;
  /** Make both fields required (default: true) */
  required?: boolean;
  /** Override the City field label (default: "City / District") */
  cityLabel?: string;
  /** Override the State field label (default: "State / UT") */
  stateLabel?: string;
}

export const CityStateSelector: React.FC<CityStateSelectorProps> = ({
  city,
  state,
  onCityChange,
  onStateChange,
  required = true,
  cityLabel = 'City / District',
  stateLabel = 'State / UT',
}) => {
  const [autoFilled, setAutoFilled] = useState(false);

  const handleCityChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextValues = resolveCityStateChange(e.target.value, lookupState);

    onCityChange(nextValues.city);
    onStateChange(nextValues.state);
    setAutoFilled(nextValues.autoFilled);
  };

  const handleStateChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setAutoFilled(false);
    onStateChange(e.target.value);
  };

  const inputCls =
    'w-full px-4 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 ' +
    'rounded-xl focus:ring-4 focus:ring-brand-500/10 outline-none transition dark:text-white font-bold text-sm uppercase';

  const selectCls =
    'w-full px-4 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 ' +
    'rounded-xl font-bold dark:text-white text-sm outline-none appearance-none cursor-pointer ' +
    'focus:ring-4 focus:ring-brand-500/10 transition';

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

      {/* ── City input ── */}
      <div className="space-y-1">
        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">
          {cityLabel}
        </label>
        <input
          type="text"
          required={required}
          value={city}
          onChange={handleCityChange}
          className={inputCls}
          placeholder={`e.g. ${cityLabel === 'City / District' ? 'MUMBAI' : cityLabel.toUpperCase()}`}
        />
      </div>

      {/* ── State dropdown (with auto-fill badge) ── */}
      <div className="space-y-1">
        <div className="flex items-center justify-between px-1">
          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest">
            {stateLabel}
          </label>
          {autoFilled && state && (
            <span className="flex items-center gap-1 text-[9px] font-black uppercase tracking-widest text-emerald-500">
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
              </svg>
              Auto-filled
            </span>
          )}
        </div>
        <select
          required={required}
          value={state}
          onChange={handleStateChange}
          className={`${selectCls} ${autoFilled && state ? 'border-emerald-300 dark:border-emerald-600 bg-emerald-50 dark:bg-emerald-900/10' : ''}`}
        >
          <option value="">Select State / UT</option>
          {INDIA_STATES.map(s => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

    </div>
  );
};
