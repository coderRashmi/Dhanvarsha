function measure(raw){
 if(!raw||raw.length!==9||!raw.slice(1).every(Number.isFinite))return null;
 const [code,a,b,c,d,e,f,g,h]=raw;
 if(Math.min(a,c,e,g)<=0)return null;
 const growth=100*(g/c-1), spread=100*(h/g-d/c),half=f+h,old=b+d;
 const checks=[g>c,h>0&&h>d,spread>=0.5,half>0&&half>old];
 return {code,growth,spread,checks,pass:checks.filter(Boolean).length,old,half,d,h};
}
function rankUniverse(rows,period,data){
 const map=new Map();
 for(const {a,i} of rows){
  const v=period[a[0]],stage=v?v[0]+1:0;
  const timing=stage===3?2:stage===2?1:0;
  for(const [ticker,name,model,role,scope] of a[3]){
   if(map.has(ticker)&&map.get(ticker).timing>=timing)continue;
   const m=measure(data[ticker]),ok=!!(timing&&m&&m.checks[1]&&m.pass>=3);
   map.set(ticker,{ticker,name,theme:a[0],scope:scope||role,i,v,stage,timing,m,ok,score:ok?timing+m.pass:0});
  }
 }
 const all=[...map.values()];
 const ranked=all.filter(x=>x.ok).sort((a,b)=>b.score-a.score||b.m.pass-a.m.pass||b.m.spread-a.m.spread||b.m.growth-a.m.growth||a.ticker.localeCompare(b.ticker));
 return {map,all,ranked,top:ranked.slice(0,10)};
}
// Earnings V1. Four aligned year-on-year comparisons; never divide by a loss.
function profitCurve(series) {
 const changes=series.slice(4).map((now,j)=>{
  const old=series[j];
  if(!old||!now||old[0]<=0||now[0]<=0)return null;
  const [s,p]=now,[a,b]=old;
  return {sales:100*(s/a-1),op:b>0?100*(p/b-1):null,margin:100*(p/s-b/a),positive:p>0,up:s>a&&p>b&&p>0};
 });
 const marks=changes.map((c,i)=>{
  const prev=changes[i-1], prior=changes[i-2];
  if(!c)return [0,'No comparison'];
  if(!c.positive)return [1,'Operating loss or break-even'];
  if(c.op===null)return [2,'Return to profit'];
  if(!c.up)return [5,'Slower sales or profit'];
  if(!prev?.up||prev.op===null)return [2,'First signal'];
  if(c.margin>=0.5&&prev.margin>0&&c.op>prev.op&&c.op>c.sales&&prior?.up&&prior.op!==null&&prev.op>prior.op)
   return [3,'Two increases in growth'];
  if(c.op<prev.op&&prior?.op!=null&&prev.op<prior.op)return [5,'Growth cooling'];
  return [4,'Sustained growth'];
 });
 // Require the complete window for confirmed acceleration.
 if(marks[3][0]===3&&changes.includes(null))marks[3]=[2,'Short history'];
 return {changes,marks};
}
// Publish each new quarter with its own id, label, eight period names,
// sector rows, reviews, source codes, financials, evidence and IPOs.
// New data goes in the release. Never change historical D1 records.
function analyse(input){
 const data={},earnings={};
 for(const [t,series] of Object.entries(input.history)){
  if(series.length!==8||series.some(pair=>pair!==null&&(pair.length!==2||!pair.every(Number.isFinite))))throw Error('Invalid series '+t);
  const pairs=[2,3,6,7].map(i=>series[i]);
  if(pairs.every(Boolean))data[t]=[input.codes[t],...pairs.flat()];
  earnings[t]=profitCurve(series);
 }
 const rows=input.rows.map(([g,...a],i)=>({g,a,i}));
 const {all,top}=rankUniverse(rows,input.reviews,data);
 return {...input,earnings,all,top:top.map(x=>x.ticker),algorithm:'rank-1 / earnings-1'};
}
const archiveDDL='CREATE TABLE IF NOT EXISTS dv_quarter_history (quarter TEXT PRIMARY KEY, version TEXT NOT NULL, saved_at TEXT DEFAULT CURRENT_TIMESTAMP, snapshot TEXT NOT NULL CHECK(json_valid(snapshot)))';
async function archive(db){
 const read=async()=> (await db.prepare('SELECT quarter,snapshot FROM dv_quarter_history WHERE quarter<=? ORDER BY quarter').bind(release.id).all()).results;
 let records;
 try {records=await read()}catch(e){if(!/no such table/i.test(String(e)+String(e.cause)))throw e;await db.prepare(archiveDDL).run();records=await read()}
 if(!records.some(r=>r.quarter===release.id)){
  const result=analyse(release);
  await db.prepare('INSERT OR IGNORE INTO dv_quarter_history(quarter,version,snapshot) VALUES (?,?,?)').bind(result.id,result.algorithm,JSON.stringify(result)).run();
  records=await read();
 }
 if(!records.some(r=>r.quarter===release.id))throw Error('Archive write not verified');
 return records.map(r=>JSON.parse(r.snapshot));
}

// Quarterly rerun: replace only this release with the next FY/Q id, label,
// source mappings, dated reviews and rolling 8-quarter sales/OP pairs (INR cr).
// Advance the months together. Use null for missing periods. Revisit proof for
// each finalist. First successful load archives the release in D1. A repeated
// publish with the same FY/Q always serves the frozen history for that quarter.
// Regression cases: at sales 100 -> 110 and prior OP 10 each quarter,
// OP [10,12,15,20] => J3, [20,20,20,20] => J4, [10,9,9,30] => J2.
const release={
 "id": "2027Q4",
 "label": "Q4 FY27 · Jan–Mar 2027",
 "review": "Dec 2026",
 "months": [
  "Dec 24",
  "Mar 25",
  "Jun 25",
  "Sep 25",
  "Dec 25",
  "Mar 26",
  "Jun 26",
  "Sep 26"
 ],
 "rows": [
  [
   0,
   "Intelligent Electric Drive Systems",
   "Motors, control software and integration for electric two- and three-wheelers",
   "Which companies own the design, win production orders and retain more value per vehicle?",
   [
    [
     "SEDEMAC",
     "SEDEMAC",
     "Controls supplier",
     "Sells motor-control systems to vehicle makers.",
     "Pairs motors with sensorless control. Track production wins and controller revenue per vehicle.",
     "7"
    ],
    [
     "INDNIPPON",
     "India Nippon Electricals",
     "Component supplier",
     "Sells vehicle electronics and ignition products.",
     "Offers traction motors, controllers and converters. Check the share of sales from EV programmes.",
     "6"
    ],
    [
     "SONACOMS",
     "Sona Comstar",
     "Drivetrain supplier",
     "Supplies drivetrain components and electric motors to manufacturers.",
     "Track traction motor volumes, product mix and the share of new orders reaching production.",
     "8"
    ],
    [
     "UNOMINDA",
     "Uno Minda",
     "Supplier · Joint venture",
     "Supplies vehicle systems through its own businesses and joint ventures.",
     "Traction motors feature in its two- and three-wheeler range. Track orders and local production through the Bühler venture.",
     "16"
    ],
    [
     "MINDACORP",
     "Minda Corporation",
     "Supplier · Joint venture",
     "Sells automotive electronics and powertrain components.",
     "Track motor and controller orders separately from chargers and converters. Verify vehicle class before counting revenue.",
     "3"
    ],
    [
     "GREAVESCOT",
     "Greaves Cotton",
     "Supplier & vehicle group",
     "Sells engines and drive systems and participates in EVs through group businesses.",
     "Track motor and controller sales to external customers separately from group vehicle volumes.",
     "4"
    ],
    [
     "TVSMOTOR",
     "TVS Motor",
     "Vehicle manufacturer",
     "Sells scooters and other vehicles through its dealer network.",
     "Integrates the electric drive into its vehicles. Verify which parts it makes and which it sources for each model.",
     "10"
    ],
    [
     "BAJAJ_AUTO",
     "Bajaj Auto",
     "Vehicle manufacturer",
     "Sells two- and three-wheelers including electric models.",
     "In-house motor and controls design can reduce sourcing costs. Check manufacturing scope and margin per vehicle.",
     "1"
    ],
    [
     "M&M",
     "Mahindra & Mahindra",
     "Vehicle manufacturer",
     "Sells last-mile electric vehicles through Mahindra Last Mile Mobility.",
     "Track three-wheeler volumes, sourcing arrangements and drive-system cost per vehicle.",
     "5"
    ]
   ]
  ],
  [
   0,
   "Gas Infrastructure-as-a-Service",
   "Terminals, storage, regasification and cryogenic equipment",
   "How much revenue is contracted, and how much depends on throughput and commodity prices?",
   [
    [
     "AEGISLOG",
     "Aegis Logistics",
     "Logistics operator",
     "Provides LPG sourcing, handling and distribution.",
     "Separate handling income from trading margins. Check overlap with Aegis Vopak before combining exposures.",
     "11"
    ],
    [
     "AEGISVOPAK",
     "Aegis Vopak Terminals",
     "Terminal operator",
     "Operates liquid and gas storage terminals.",
     "Track contracted storage, utilisation and new capacity at each port.",
     "12"
    ],
    [
     "PETRONET",
     "Petronet LNG",
     "Regasification operator",
     "Receives LNG, stores it and converts it back to gas.",
     "Track capacity bookings and actual regasification volumes separately.",
     "13"
    ],
    [
     "LINDEINDIA",
     "Linde India",
     "Industrial gases",
     "Supplies industrial gases and builds on-site supply systems.",
     "Review long-term supply contracts and plant utilisation separately from LPG terminals.",
     "15"
    ],
    [
     "INOXINDIA",
     "INOX India",
     "Equipment supplier",
     "Sells cryogenic tanks and transport equipment.",
     "Benefits from infrastructure construction through equipment orders. Track order conversion rather than terminal fees.",
     "14"
    ]
   ]
  ],
  [
   0,
   "Indigenous Defence Sensors & RF Electronics",
   "Radar, sensing and signal processing",
   "Which qualified systems convert into repeat production orders?",
   [
    [
     "ASTRAMICRO",
     "Astra Microwave",
     "RF electronics",
     "Microwave subsystems"
    ],
    [
     "DATAPATTNS",
     "Data Patterns",
     "Defence electronics",
     "Radar and electronic systems"
    ],
    [
     "TONBO",
     "Tonbo Imaging",
     "Imaging",
     "Thermal and electro-optical sensors"
    ],
    [
     "CENTUM",
     "Centum Electronics",
     "Electronics",
     "High-reliability assemblies"
    ],
    [
     "PARAS",
     "Paras Defence",
     "Optics",
     "Defence optics and electronics"
    ]
   ]
  ],
  [
   0,
   "Defence Electronics & Embedded Systems",
   "Mission electronics and manufacturing",
   "Are programmes moving from development to production?",
   [
    [
     "APOLLO",
     "Apollo Micro Systems",
     "Systems supplier",
     "Mission electronics"
    ],
    [
     "CYIENTDLM",
     "Cyient DLM",
     "Contract manufacturer",
     "Aerospace and defence assemblies"
    ],
    [
     "ZENTEC",
     "Zen Technologies",
     "Defence systems",
     "Simulators and counter-drone systems"
    ]
   ]
  ],
  [
   0,
   "Autonomous Defence & Drones",
   "Unmanned aircraft and engineering services",
   "Which platforms have repeat orders and service revenue?",
   [
    [
     "IDEAFORGE",
     "ideaForge",
     "Drone manufacturer",
     "Unmanned aerial platforms"
    ],
    [
     "CYIENT",
     "Cyient",
     "Engineering services",
     "Aerospace engineering and autonomy exposure"
    ]
   ]
  ],
  [
   0,
   "HVDC & Advanced Grid Infrastructure",
   "Transmission, conversion and grid stability",
   "Which suppliers retain the value in local manufacturing?",
   [
    [
     "GVT&D",
     "GE Vernova T&D India",
     "Grid equipment",
     "High-voltage transmission systems"
    ],
    [
     "POWERINDIA",
     "Hitachi Energy India",
     "Grid technology",
     "HVDC and grid integration"
    ],
    [
     "ENRIN",
     "Siemens Energy India",
     "Power equipment",
     "Grid technologies"
    ],
    [
     "QPOWER",
     "Quality Power",
     "Electrical equipment",
     "High-voltage components"
    ]
   ]
  ],
  [
   0,
   "AI Optical Fibre & Preforms",
   "Fibre manufacturing and network expansion",
   "Is utilisation rising alongside realisations per kilometre?",
   [
    [
     "HFCL",
     "HFCL",
     "Telecom equipment",
     "Fibre cables and preform integration"
    ],
    [
     "STLTECH",
     "Sterlite Technologies",
     "Optical networks",
     "Optical fibre and connectivity"
    ]
   ]
  ],
  [
   0,
   "AI Optical Interconnects & Photonics",
   "Optical transport and packaging",
   "Are customer trials becoming commercial shipments?",
   [
    [
     "IZMO",
     "IZMO",
     "Technology services",
     "Photonics packaging exposure"
    ],
    [
     "TEJASNET",
     "Tejas Networks",
     "Telecom equipment",
     "Optical transmission systems"
    ]
   ]
  ],
  [
   0,
   "Advanced PCB & HDI Fabrication",
   "Local fabrication of complex bare boards",
   "Which plants have commercial yields and customers?",
   [
    [
     "KAYNES",
     "Kaynes Technology",
     "Electronics manufacturing",
     "PCB fabrication expansion"
    ],
    [
     "AMBER",
     "Amber Enterprises",
     "Manufacturing group",
     "PCB exposure through group businesses"
    ],
    [
     "BCCFUBA",
     "BCC Fuba",
     "PCB manufacturer",
     "Bare boards and eligibility for the size filter"
    ]
   ]
  ],
  [
   0,
   "Advanced Electronics Manufacturing",
   "Assembly and integrated manufacturing",
   "Do margins and local content rise with volume?",
   [
    [
     "SYRMA",
     "Syrma SGS Technology",
     "Contract manufacturing",
     "Electronic systems and assemblies"
    ],
    [
     "SAHASRA",
     "Sahasra Electronic Solutions",
     "Electronics supplier",
     "PCB assembly and electronic products"
    ]
   ]
  ],
  [
   0,
   "AI Data Centre Liquid Cooling",
   "Fluid connections for higher rack densities",
   "Can we isolate cooling-specific revenue?",
   [
    [
     "AEROFLEX",
     "Aeroflex Industries",
     "Industrial components",
     "Flexible metallic hoses for cooling applications"
    ]
   ]
  ],
  [
   0,
   "Indigenous AI Servers & HPC",
   "Server design and high-performance computing",
   "Does local engineering protect gross margin?",
   [
    [
     "NETWEB",
     "Netweb Technologies",
     "Computing systems",
     "High-performance servers and AI infrastructure"
    ]
   ]
  ],
  [
   0,
   "Semiconductor Equipment & Precision Subsystems",
   "Precision components for equipment makers",
   "Which customers have qualified these parts for repeat production?",
   [
    [
     "ASMTEC",
     "ASM Technologies",
     "Engineering services",
     "Semiconductor equipment engineering"
    ],
    [
     "MILLWORKS",
     "Millworks Technologies",
     "Precision engineering",
     "Machined parts for semiconductor equipment"
    ],
    [
     "UNIMECH",
     "Unimech Aerospace",
     "Precision manufacturing",
     "Adjacent precision capabilities and semiconductor orders"
    ],
    [
     "MTARTECH",
     "MTAR Technologies",
     "Engineering supplier",
     "Adjacent complex assemblies and qualification progress"
    ]
   ]
  ],
  [
   0,
   "Precision Castings & Forgings",
   "Critical parts for engines, aerospace and energy",
   "Are higher-value parts improving returns on new capacity?",
   [
    [
     "HAPPYFORGE",
     "Happy Forgings",
     "Forgings",
     "Machined components"
    ],
    [
     "CRAFTSMAN",
     "Craftsman Automation",
     "Manufacturing",
     "Machining and casting capacity"
    ],
    [
     "BHARATFORG",
     "Bharat Forge",
     "Forgings",
     "Industrial and vehicle components"
    ],
    [
     "PTCIL",
     "PTC Industries",
     "Metallurgy",
     "Precision alloy castings"
    ],
    [
     "INVPRECQ",
     "Investment & Precision Castings",
     "Foundry",
     "Investment castings"
    ],
    [
     "SANSERA",
     "Sansera Engineering",
     "Precision manufacturing",
     "Engineered components"
    ]
   ]
  ],
  [
   0,
   "Battery Electrolytes & Advanced Materials",
   "Specialty inputs for cell manufacturing",
   "Are customer approvals translating to offtake?",
   [
    [
     "NEOGEN",
     "Neogen Chemicals",
     "Specialty chemicals",
     "Electrolyte salts and formulations"
    ],
    [
     "FLUOROCHEM",
     "Gujarat Fluorochemicals",
     "Fluorochemicals",
     "Battery materials through group businesses"
    ]
   ]
  ],
  [
   0,
   "Battery Energy Storage Systems",
   "Grid storage projects and battery packs",
   "Which participants retain margins after financing and warranties?",
   [
    [
     "PACEDIGITK",
     "Pace Digitek",
     "Project developer",
     "Utility-scale battery storage"
    ],
    [
     "KABRAEXTRU",
     "Kabra Extrusiontechnik",
     "Industrial equipment group",
     "Battery packs through Battrixx"
    ]
   ]
  ],
  [
   0,
   "Bearings & Rotating Components",
   "Precision motion and high-specification parts",
   "Are new qualifications expanding the addressable market?",
   [
    [
     "HARSHA",
     "Harsha Engineers",
     "Precision engineering",
     "Bearing cages"
    ],
    [
     "NRBBEARING",
     "NRB Bearings",
     "Bearings",
     "Needle and roller bearings"
    ],
    [
     "ROLEXRINGS",
     "Rolex Rings",
     "Forgings",
     "Bearing rings"
    ],
    [
     "SANSERA",
     "Sansera Engineering",
     "Precision manufacturing",
     "Machined rotating components"
    ]
   ]
  ],
  [
   0,
   "Precision CNC Machine Tools",
   "Domestic machine tools and industrial automation",
   "Are orders becoming deliveries and operating cash flow?",
   [
    [
     "MACPOWER",
     "Macpower CNC Machines",
     "Capital equipment",
     "CNC turning and machining centres"
    ],
    [
     "JYOTICNC",
     "Jyoti CNC Automation",
     "Capital equipment",
     "Advanced machining systems"
    ]
   ]
  ],
  [
   1,
   "Digital Payments & Merchant Infrastructure",
   "Payments, merchant devices and services",
   "Which businesses earn recurring fees after incentives?",
   [
    [
     "PAYTM",
     "One97 Communications · Paytm",
     "Payments platform",
     "Merchant devices and payment services"
    ],
    [
     "PINELABS",
     "Pine Labs",
     "Merchant platform",
     "Checkout and merchant technology"
    ],
    [
     "MOBIKWIK",
     "One MobiKwik Systems",
     "Digital finance",
     "Payments and financial distribution"
    ]
   ]
  ],
  [
   1,
   "Investing & Capital Market Platforms",
   "Brokerage, exchanges and depositories",
   "How much income depends on trading activity rather than assets held?",
   [
    [
     "GROWW",
     "Groww · Billionbrains Garage Ventures",
     "Investment platform",
     "Retail brokerage and investment distribution"
    ],
    [
     "NSE",
     "National Stock Exchange of India",
     "Exchange",
     "Equity and derivatives trading"
    ],
    [
     "BSE",
     "BSE",
     "Exchange",
     "Trading and listing services"
    ],
    [
     "MCX",
     "Multi Commodity Exchange",
     "Exchange",
     "Commodity derivatives"
    ],
    [
     "CDSL",
     "Central Depository Services",
     "Depository",
     "Demat accounts and securities servicing"
    ]
   ]
  ]
 ],
 "reviews": {
  "Intelligent Electric Drive Systems": [
   1,
   "Electric drives",
   "SEDEMAC passed five million cumulative scooter controllers in October. The total combines starter-generator and EV units. Pure EV traction growth remains unclear.",
   "Separate EV motor volumes from starter controls and verify margins.",
   "https://nsearchives.nseindia.com/corporate/SEDEMAC2007_03112026214633_20261103-IntimationofPressRelease.pdf#page=2"
  ],
  "Gas Infrastructure-as-a-Service": [
   2,
   "Gas infrastructure",
   "Aegis Vopak reported Q2 FY27 revenue up 17% and EBITDA up 22% as new capacity ramped. The figures also include liquids.",
   "Check gas-only utilisation, contracted throughput and cash returns at the new terminals.",
   "https://nsearchives.nseindia.com/corporate/AEGISCHEM_10112026224806_ALL_Earning_callCV_Transcript_Signed.pdf#page=5"
  ],
  "Indigenous Defence Sensors & RF Electronics": [
   1,
   "Defence sensors & RF",
   "Data Patterns recorded ₹133 crore of Q2 operating revenue against ₹307 crore a year earlier. Lumpy deliveries obscure the timing of an upturn.",
   "Look for accepted deliveries and collections across at least two suppliers.",
   "https://nsearchives.nseindia.com/corporate/Datapatterns_06112026184749_OutcomeofBoardMeeting06Nov2026.pdf#page=5"
  ],
  "Defence Electronics & Embedded Systems": [
   3,
   "Defence electronics",
   "Cyient DLM reported a record order book and 9.5% year-on-year EBITDA growth in Q2. Defence is only part of the business.",
   "Check repeat programme revenue and margins specific to defence.",
   "https://www.cyientdlm.com/press-releases/cyient-dlm-announces-q2-fy27-results/"
  ],
  "Autonomous Defence & Drones": [
   2,
   "Autonomous drones",
   "ideaForge reported positive H1 FY27 profit after tax and executed over half its opening order book. One large delivery cycle could explain the turn.",
   "Check whether new orders replace deliveries and cash collections follow.",
   "https://nsearchives.nseindia.com/corporate/IDEAFORGE_02112026204624_Press_Release_02112026.pdf#page=2"
  ],
  "HVDC & Advanced Grid Infrastructure": [
   3,
   "HVDC & grid",
   "Hitachi Energy India reported a record Q2 FY27 backlog. Non-HVDC orders also grew, so the broader grid cycle matters.",
   "Separate HVDC conversion and local value added from the wider order book.",
   "https://www.hitachienergy.com/in/en/news-and-events/press-releases/2026/11/hitachi-energy-india-limited-delivers-strong-q2fy27-performance-strong-market-momentum-drives-orders-revenue-growth-and-record-backlog"
  ],
  "AI Optical Fibre & Preforms": [
   3,
   "Optical fibre",
   "STL reported record Q2 FY27 revenue, EBITDA and open orders. These totals include products beyond preforms.",
   "Check fibre utilisation and revenue per kilometre.",
   "https://stl.tech/press-release/stl-achieves-record-q2-fy27-with-highest-ever-revenue-ebitda-and-open-order-book/"
  ],
  "AI Optical Interconnects & Photonics": [
   0,
   "Optical interconnects",
   "IZMO described a larger packaging proposal including silicon photonics in December. Approvals and funding remained open.",
   "Look for financing, qualified customers and commercial shipments.",
   "https://nsearchives.nseindia.com/corporate/IZMO_14122026093318_Intimation.pdf#page=17"
  ],
  "Advanced PCB & HDI Fabrication": [
   1,
   "Advanced PCBs",
   "A December rating disclosure for Kaynes described PCB trials and expected commercial production in Q4 FY27. Expected output is still a forecast.",
   "Check board yields, customer acceptance and paid repeat shipments.",
   "https://nsearchives.nseindia.com/corporate/KAYNESTECH_05122026151605_CreditRating.pdf#page=4"
  ],
  "Advanced Electronics Manufacturing": [
   3,
   "Electronics assembly",
   "Syrma reported Q2 FY27 revenue up 73% and operating EBITDA up 68% year on year. Volume is growing faster than profit.",
   "Check cash conversion and customer mix as volumes expand.",
   "https://nsearchives.nseindia.com/corporate/SYRMASGS_06112026164904_EarningsCallTranscriptReg30September3026Signed.pdf#page=6"
  ],
  "AI Data Centre Liquid Cooling": [
   2,
   "Liquid cooling",
   "Aeroflex reported a long-term US supply agreement and orders for data-centre cooling components. The revenue split remains unclear.",
   "Confirm shipments, repeat orders and gross margins for cooling products.",
   "https://nsearchives.nseindia.com/corporate/SATINDUSTRIES_04112026190725_Investor_ppt_outcome.pdf#page=11"
  ],
  "Indigenous AI Servers & HPC": [
   3,
   "AI servers & HPC",
   "Netweb reported AI systems at 59.9% of H1 FY27 operating revenue. A few large projects can make growth uneven.",
   "Check repeat commercial orders outside major public projects.",
   "https://nsearchives.nseindia.in/corporate/NETWEB1234_24102026163230_Press_release_30092026.pdf#page=2"
  ],
  "Semiconductor Equipment & Precision Subsystems": [
   2,
   "Chip equipment",
   "ASM reported 74% company-wide revenue growth in Q2 FY27. Our December review identified early localisation opportunities. Segment profitability is unresolved.",
   "Verify recurring equipment orders from independent customers and segment margins.",
   "https://asmltd.com/wp-content/uploads/2026/12/Reg.-30-Investors-Presentation-for-the-quarter-ended-September-30-2026.pdf#page=7"
  ],
  "Precision Castings & Forgings": [
   1,
   "Castings & forgings",
   "Happy Forgings cited about ₹300 crore of data-centre application orders in November. Orders can precede earnings by several quarters.",
   "Check shipment dates, utilisation and margins on the new programmes.",
   "https://nsearchives.nseindia.com/corporate/9876964720_13112026122617_TranscriptEarningscall13112026.pdf#page=9"
  ],
  "Battery Electrolytes & Advanced Materials": [
   0,
   "Battery materials",
   "Neogen discussed customer sample testing and the transfer of approvals to a new facility in November.",
   "Verify plant-specific approvals and contracted volumes.",
   "https://nsearchives.nseindia.com/corporate/NEOGEN_08112026234145_Transcript.pdf#page=17"
  ],
  "Battery Energy Storage Systems": [
   1,
   "Battery storage",
   "Pace Digitek doubled annual battery storage manufacturing capacity to 5 GWh in August. Capacity alone cannot establish profitable demand.",
   "Check commissioned projects, payments and warranty provisions.",
   "https://pacedigitek.com/Pace%20pdfs/Press%20Releases/Press%20Release%20Documents/Press%20Release_31.10.2026.pdf#page=3"
  ],
  "Bearings & Rotating Components": [
   1,
   "Precision bearings",
   "Harsha Engineers anticipated a second-half ramp in large bearing cages. This is management guidance.",
   "Confirm realised volumes and margins in the next results.",
   "https://nsearchives.nseindia.com/corporate/Harsha_06112026142552_Transcript_of_Earning_Call_Q2FY2027.pdf#page=4"
  ],
  "Precision CNC Machine Tools": [
   3,
   "CNC machine tools",
   "Jyoti CNC reported ₹602 crore of Q2 FY27 operating revenue versus ₹508 crore a year earlier. Its commercial base is already substantial.",
   "Check receivables and operating cash flow against equipment deliveries.",
   "https://nsearchives.nseindia.com/corporate/JYOTICNC_NSE_03112026115810_Outcome_of_BM_03112026.pdf#page=11"
  ],
  "Digital Payments & Merchant Infrastructure": [
   4,
   "Digital payments",
   "Paytm reported 1.64 crore merchant subscriptions in September, up 27 lakh year on year. This is an established distribution network.",
   "Check retention and contribution per device after incentives.",
   "https://paytm.com/document/ir/financial-results/fy2026-27/Paytm_Q2-FY-27--INR.pdf#page=1"
  ],
  "Investing & Capital Market Platforms": [
   4,
   "Investing platforms",
   "Groww tracks customers and assets across multiple platforms. Its user totals can overlap across platforms.",
   "Check revenue per active client and retained assets through a quieter trading period.",
   "https://groww.in/investor-relations"
  ]
 },
 "sources": [
  "https://www.tvsmotor.com/media/press-release/prime-minister-at-the-tvs-motor-pavilion",
  "https://www.bajajauto.com/-/media/images/bajajauto/media-kit/press-release/new-annual-reports/fy2025-26/bajaj-auto-annual-report-2025-26.pdf#page=40",
  "https://archives.nseindia.com/corporate/UNOMINDA_10112022132854_Press_Release_JV_with_Buehler_Motors.pdf#page=2",
  "https://sparkminda.com/products-and-solutions/electric-vehicle-mobility-division",
  "https://greavescotton.com/mobility-solutions/e-powertrain/",
  "https://www.mahindra.com/sites/default/files/2026-02/SEIntimationLaunchofUdo12022026.pdf#page=5",
  "https://indianippon.com/about-us",
  "https://www.sedemac.com/motors",
  "https://www.bseindia.com/bseplus/AnnualReport/543300/73238543300.pdf#page=26",
  "https://bsmedia.business-standard.com/_media/bs/data/announcements/bse/30012026/7c1a4d1f-7137-4db7-99c7-f44f6583cc3f.pdf#page=1",
  "https://www.tvsmotor.com/-/media/89eede0275954900b9f7e2ebc129c354.ashx#page=13",
  "https://aegisindia.com/gas-logistics-enquiry/",
  "https://www.aegisvopak.com/",
  "https://petronetlng.in/web/pertonetlng/dahej-terminal",
  "https://www.inoxcva.com/rigid-chassis-tanks.php",
  "https://www.linde.in/news-and-media/local-news/2024/linde-signs-agreements-to-de-captivate-two-air-separation-units",
  "https://www.unominda.com/uploads/investor/Invites_announcement/Uno%20Minda%20Investor%20Presentation%20Q2%20FY27.pdf#page=27"
 ],
 "codes": {
  "SEDEMAC": "SEDEMAC",
  "SONACOMS": "SONACOMS",
  "UNOMINDA": "UNOMINDA",
  "MINDACORP": "MINDACORP",
  "GREAVESCOT": "GREAVESCOT",
  "TVSMOTOR": "TVSMOTOR",
  "BAJAJ_AUTO": "BAJAJ-AUTO",
  "M&M": "M&M",
  "AEGISLOG": "AEGISLOG",
  "AEGISVOPAK": "AEGISVOPAK",
  "PETRONET": "PETRONET",
  "LINDEINDIA": "LINDEINDIA",
  "INOXINDIA": "INOXINDIA",
  "ASTRAMICRO": "ASTRAMICRO",
  "DATAPATTNS": "DATAPATTNS",
  "TONBO": "TONBO",
  "CENTUM": "CENTUM",
  "PARAS": "PARAS",
  "IDEAFORGE": "IDEAFORGE",
  "CYIENT": "CYIENT",
  "KAYNES": "KAYNES",
  "AMBER": "AMBER",
  "BCCFUBA": "517246",
  "AEROFLEX": "AEROFLEX",
  "ASMTEC": "526433",
  "UNIMECH": "UNIMECH",
  "HAPPYFORGE": "HAPPYFORGE",
  "CRAFTSMAN": "CRAFTSMAN",
  "BHARATFORG": "BHARATFORG",
  "PTCIL": "PTCIL",
  "INVPRECQ": "INVPRECQ",
  "SANSERA": "SANSERA",
  "PACEDIGITK": "PACEDIGITK",
  "KABRAEXTRU": "KABRAEXTRU",
  "HARSHA": "HARSHA",
  "NRBBEARING": "NRBBEARING",
  "ROLEXRINGS": "ROLEXRINGS",
  "MACPOWER": "MACPOWER",
  "JYOTICNC": "JYOTICNC",
  "NEOGEN": "NEOGEN",
  "FLUOROCHEM": "FLUOROCHEM",
  "INDNIPPON": "INDNIPPON",
  "MTARTECH": "MTARTECH"
 },
 "history": {
  "SEDEMAC": [
   null,
   [
    180,
    28
   ],
   [
    217,
    43
   ],
   [
    286,
    61
   ],
   [
    267,
    51
   ],
   [
    288,
    60
   ],
   [
    310,
    59
   ],
   [
    401,
    76
   ]
  ],
  "SONACOMS": [
   [
    868,
    234
   ],
   [
    865,
    231
   ],
   [
    854,
    206
   ],
   [
    1138,
    284
   ],
   [
    1200,
    296
   ],
   [
    1258,
    296
   ],
   [
    1301,
    293
   ],
   [
    1536,
    346
   ]
  ],
  "UNOMINDA": [
   [
    4184,
    457
   ],
   [
    4528,
    527
   ],
   [
    4489,
    543
   ],
   [
    4814,
    552
   ],
   [
    5018,
    554
   ],
   [
    5336,
    603
   ],
   [
    5557,
    572
   ],
   [
    6655,
    733
   ]
  ],
  "MINDACORP": [
   [
    1253,
    144
   ],
   [
    1321,
    153
   ],
   [
    1386,
    156
   ],
   [
    1535,
    178
   ],
   [
    1560,
    184
   ],
   [
    1704,
    203
   ],
   [
    1846,
    212
   ],
   [
    2189,
    257
   ]
  ],
  "GREAVESCOT": [
   [
    751,
    40
   ],
   [
    823,
    46
   ],
   [
    745,
    57
   ],
   [
    815,
    52
   ],
   [
    875,
    62
   ],
   [
    1000,
    68
   ],
   [
    974,
    56
   ],
   [
    1176,
    73
   ]
  ],
  "TVSMOTOR": [
   [
    11035,
    1633
   ],
   [
    11542,
    1904
   ],
   [
    12210,
    1803
   ],
   [
    14051,
    2110
   ],
   [
    14756,
    2267
   ],
   [
    15053,
    2172
   ],
   [
    16296,
    2343
   ],
   [
    19474,
    2721
   ]
  ],
  "BAJAJ_AUTO": [
   [
    13169,
    2751
   ],
   [
    12646,
    2358
   ],
   [
    13133,
    2793
   ],
   [
    15735,
    2829
   ],
   [
    16204,
    3730
   ],
   [
    17832,
    3075
   ],
   [
    21689,
    4528
   ],
   [
    25126,
    4896
   ]
  ],
  "M&M": [
   [
    41470,
    8231
   ],
   [
    42599,
    7942
   ],
   [
    45529,
    8412
   ],
   [
    46106,
    8940
   ],
   [
    52100,
    10160
   ],
   [
    54982,
    10127
   ],
   [
    58188,
    10827
   ],
   [
    57553,
    10221
   ]
  ],
  "AEGISLOG": [
   [
    1707,
    233
   ],
   [
    1705,
    409
   ],
   [
    1719,
    240
   ],
   [
    2294,
    291
   ],
   [
    1725,
    297
   ],
   [
    2594,
    624
   ],
   [
    2357,
    714
   ],
   [
    2213,
    434
   ]
  ],
  "AEGISVOPAK": [
   [
    162,
    119
   ],
   [
    199,
    144
   ],
   [
    208,
    155
   ],
   [
    232,
    173
   ],
   [
    239,
    179
   ],
   [
    243,
    179
   ],
   [
    234,
    179
   ],
   [
    271,
    212
   ]
  ],
  "PETRONET": [
   [
    12227,
    1247
   ],
   [
    12316,
    1512
   ],
   [
    11880,
    1159
   ],
   [
    11009,
    1117
   ],
   [
    11164,
    1198
   ],
   [
    9442,
    1861
   ],
   [
    5558,
    1535
   ],
   [
    7202,
    1662
   ]
  ],
  "LINDEINDIA": [
   [
    606,
    192
   ],
   [
    592,
    210
   ],
   [
    571,
    197
   ],
   [
    644,
    282
   ],
   [
    701,
    257
   ],
   [
    614,
    173
   ],
   [
    694,
    201
   ],
   [
    723,
    232
   ]
  ],
  "INOXINDIA": [
   [
    334,
    69
   ],
   [
    369,
    81
   ],
   [
    340,
    76
   ],
   [
    358,
    78
   ],
   [
    429,
    94
   ],
   [
    461,
    95
   ],
   [
    371,
    76
   ],
   [
    456,
    89
   ]
  ],
  "ASTRAMICRO": [
   [
    259,
    76
   ],
   [
    408,
    118
   ],
   [
    200,
    41
   ],
   [
    215,
    48
   ],
   [
    260,
    83
   ],
   [
    488,
    161
   ],
   [
    177,
    33
   ],
   [
    263,
    88
   ]
  ],
  "DATAPATTNS": [
   [
    117,
    54
   ],
   [
    396,
    149
   ],
   [
    99,
    32
   ],
   [
    307,
    68
   ],
   [
    173,
    81
   ],
   [
    345,
    193
   ],
   [
    116,
    31
   ],
   [
    133,
    31
   ]
  ],
  "TONBO": [
   null,
   null,
   [
    69,
    15
   ],
   [
    9,
    -3
   ],
   null,
   null,
   [
    36,
    -13
   ],
   [
    183,
    44
   ]
  ],
  "CENTUM": [
   [
    273,
    27
   ],
   [
    267,
    46
   ],
   [
    179,
    28
   ],
   [
    277,
    20
   ],
   [
    237,
    32
   ],
   [
    340,
    49
   ],
   [
    204,
    24
   ],
   [
    312,
    40
   ]
  ],
  "PARAS": [
   [
    86,
    22
   ],
   [
    108,
    28
   ],
   [
    93,
    22
   ],
   [
    106,
    30
   ],
   [
    106,
    26
   ],
   [
    171,
    43
   ],
   [
    128,
    32
   ],
   [
    151,
    45
   ]
  ],
  "IDEAFORGE": [
   [
    17.61,
    -17.47
   ],
   [
    20.31,
    -21.85
   ],
   [
    12.78,
    -19.08
   ],
   [
    40.76,
    -11.28
   ],
   [
    31.55,
    -26.53
   ],
   [
    141.04,
    61.71
   ],
   [
    68.59,
    2.33
   ],
   [
    91.29,
    16.96
   ]
  ],
  "CYIENT": [
   [
    1926,
    278
   ],
   [
    1909,
    298
   ],
   [
    1712,
    228
   ],
   [
    1781,
    214
   ],
   [
    1848,
    235
   ],
   [
    1927,
    222
   ],
   [
    2076,
    263
   ],
   [
    2235,
    309
   ]
  ],
  "KAYNES": [
   [
    661,
    94
   ],
   [
    984,
    168
   ],
   [
    673,
    113
   ],
   [
    912,
    147
   ],
   [
    804,
    119
   ],
   [
    1243,
    194
   ],
   [
    946,
    138
   ],
   [
    953,
    120
   ]
  ],
  "AMBER": [
   [
    2133,
    150
   ],
   [
    3754,
    282
   ],
   [
    3449,
    250
   ],
   [
    1647,
    84
   ],
   [
    2943,
    237
   ],
   [
    4148,
    291
   ],
   [
    3888,
    312
   ],
   [
    2627,
    98
   ]
  ],
  "BCCFUBA": [
   [
    13.4,
    2.18
   ],
   [
    12.72,
    1.76
   ],
   [
    15.5,
    2.48
   ],
   [
    17.01,
    2.63
   ],
   [
    17.29,
    2.43
   ],
   [
    22.85,
    3.17
   ],
   [
    25.27,
    5.9
   ],
   [
    29.58,
    5.81
   ]
  ],
  "AEROFLEX": [
   [
    100,
    22
   ],
   [
    92,
    19
   ],
   [
    84,
    15
   ],
   [
    111,
    26
   ],
   [
    121,
    28
   ],
   [
    126,
    30
   ],
   [
    145,
    33
   ],
   [
    207,
    50
   ]
  ],
  "ASMTEC": [
   [
    65,
    12
   ],
   [
    115,
    25
   ],
   [
    123,
    26
   ],
   [
    154,
    30
   ],
   [
    116,
    19
   ],
   [
    135,
    25
   ],
   [
    199,
    46
   ],
   [
    268,
    59
   ]
  ],
  "UNIMECH": [
   [
    54,
    16
   ],
   [
    68,
    28
   ],
   [
    63,
    20
   ],
   [
    62,
    19
   ],
   [
    34,
    2
   ],
   [
    82,
    35
   ],
   [
    108,
    39
   ],
   [
    123,
    49
   ]
  ],
  "HAPPYFORGE": [
   [
    354,
    101
   ],
   [
    352,
    102
   ],
   [
    354,
    101
   ],
   [
    377,
    116
   ],
   [
    391,
    120
   ],
   [
    424,
    133
   ],
   [
    449,
    141
   ],
   [
    501,
    153
   ]
  ],
  "CRAFTSMAN": [
   [
    1576,
    199
   ],
   [
    1749,
    244
   ],
   [
    1784,
    265
   ],
   [
    2002,
    302
   ],
   [
    2057,
    312
   ],
   [
    2226,
    359
   ],
   [
    2432,
    384
   ],
   [
    2945,
    392
   ]
  ],
  "BHARATFORG": [
   [
    3476,
    623
   ],
   [
    3853,
    679
   ],
   [
    3909,
    670
   ],
   [
    4032,
    724
   ],
   [
    4343,
    746
   ],
   [
    4528,
    777
   ],
   [
    4640,
    698
   ],
   [
    4870,
    762
   ]
  ],
  "PTCIL": [
   [
    67,
    15
   ],
   [
    122,
    29
   ],
   [
    97,
    9
   ],
   [
    125,
    26
   ],
   [
    156,
    25
   ],
   [
    225,
    73
   ],
   [
    192,
    49
   ],
   [
    224,
    56
   ]
  ],
  "INVPRECQ": [
   [
    39.6,
    4.05
   ],
   [
    42.51,
    6.05
   ],
   [
    44.09,
    6.4
   ],
   [
    44.09,
    7.33
   ],
   [
    47.36,
    7.97
   ],
   [
    50.73,
    9.21
   ],
   [
    53.38,
    11.06
   ],
   [
    58,
    12.7
   ]
  ],
  "SANSERA": [
   [
    728,
    127
   ],
   [
    782,
    127
   ],
   [
    766,
    131
   ],
   [
    825,
    142
   ],
   [
    908,
    162
   ],
   [
    999,
    193
   ],
   [
    1021,
    196
   ],
   [
    1091,
    210
   ]
  ],
  "PACEDIGITK": [
   [
    567,
    121
   ],
   [
    683,
    76
   ],
   [
    367,
    80
   ],
   [
    533,
    94
   ],
   [
    644,
    118
   ],
   [
    1097,
    163
   ],
   [
    555,
    86
   ],
   [
    808,
    159
   ]
  ],
  "KABRAEXTRU": [
   [
    121.17,
    14.03
   ],
   [
    139.54,
    4.35
   ],
   [
    85.97,
    -2.97
   ],
   [
    134.6,
    8.97
   ],
   [
    110.34,
    1.49
   ],
   [
    120.15,
    2.94
   ],
   [
    124.49,
    6.2
   ],
   [
    220.96,
    17.39
   ]
  ],
  "HARSHA": [
   [
    339,
    43
   ],
   [
    373,
    35
   ],
   [
    365,
    55
   ],
   [
    378,
    54
   ],
   [
    409,
    57
   ],
   [
    474,
    73
   ],
   [
    457,
    67
   ],
   [
    440,
    75
   ]
  ],
  "NRBBEARING": [
   [
    279,
    45
   ],
   [
    329,
    60
   ],
   [
    310,
    51
   ],
   [
    325,
    54
   ],
   [
    328,
    60
   ],
   [
    372,
    67
   ],
   [
    370,
    64
   ],
   [
    386,
    67
   ]
  ],
  "ROLEXRINGS": [
   [
    260,
    51
   ],
   [
    284,
    52
   ],
   [
    292,
    62
   ],
   [
    271,
    55
   ],
   [
    275,
    58
   ],
   [
    306,
    56
   ],
   [
    304,
    69
   ],
   [
    389,
    94
   ]
  ],
  "MACPOWER": [
   [
    60,
    8
   ],
   [
    80,
    14
   ],
   [
    61,
    8
   ],
   [
    86,
    14
   ],
   [
    86,
    16
   ],
   [
    100,
    16
   ],
   [
    95,
    15
   ],
   [
    120,
    20
   ]
  ],
  "JYOTICNC": [
   [
    450,
    113
   ],
   [
    576,
    178
   ],
   [
    410,
    100
   ],
   [
    508,
    125
   ],
   [
    576,
    155
   ],
   [
    599,
    147
   ],
   [
    508,
    109
   ],
   [
    602,
    131
   ]
  ],
  "NEOGEN": [
   [
    201.43,
    34.64
   ],
   [
    202.82,
    36.38
   ],
   [
    186.73,
    31.51
   ],
   [
    208.66,
    29.96
   ],
   [
    220.02,
    31.9
   ],
   [
    246.56,
    43.91
   ],
   [
    250.29,
    48.23
   ],
   [
    295.96,
    45.32
   ]
  ],
  "FLUOROCHEM": [
   [
    1148,
    294
   ],
   [
    1225,
    306
   ],
   [
    1281,
    344
   ],
   [
    1210,
    364
   ],
   [
    1136,
    275
   ],
   [
    1369,
    307
   ],
   [
    1588,
    426
   ],
   [
    1760,
    473
   ]
  ],
  "INDNIPPON": [
   [
    187,
    17
   ],
   [
    210,
    24
   ],
   [
    225,
    23
   ],
   [
    273,
    30
   ],
   [
    272,
    29
   ],
   [
    299,
    37
   ],
   [
    304,
    32
   ],
   [
    347,
    33
   ]
  ],
  "MTARTECH": [
   [
    174,
    33
   ],
   [
    183,
    34
   ],
   [
    156.6,
    28.4
   ],
   [
    135.6,
    17
   ],
   [
    278,
    64
   ],
   [
    306,
    62
   ],
   [
    360.7,
    85.1
   ],
   [
    406.8,
    99.2
   ]
  ]
 },
 "proof": {
  "IDEAFORGE": [
   "Confirmed",
   "Drone platform deliveries and order execution are disclosed. Watch for replenishment.",
   "https://ideaforgetech.com/uploads/Other/Transcriptfinal_website_1794374307.pdf#page=7"
  ],
  "MTARTECH": [
   "Watch",
   "Precision manufacturing is adjacent. The filing does not establish that semiconductor equipment drove earnings.",
   "https://mtar.in/wp-content/uploads/2026/11/Transcript-of-Earning-Call-held-on-30.10.2026.pdf#page=10"
  ],
  "UNIMECH": [
   "Emerging",
   "Semiconductor equipment appears in the order book. Check conversion to billings.",
   "https://www.unimechaerospace.com/documents/FinancialResults/InvestorPresentations/2026-27/Q2.pdf#page=7"
  ],
  "AEGISVOPAK": [
   "Confirmed",
   "Operates LPG terminals. Group figures also cover liquid storage.",
   "https://www.aegisvopak.com/"
  ],
  "ASMTEC": [
   "Confirmed",
   "Provides engineering to semiconductor equipment makers. Segment profit is not isolated.",
   "https://asmltd.com/semiconductor/"
  ],
  "CYIENT": [
   "Watch",
   "A historical drone deployment is documented. Current defence drone sales need confirmation.",
   "https://www.cyient.com/news/2020/4/cyient-provides-drone-based-surveillance-technology-to-support-telangana-state-police-in-implementing-covid-19-lockdown"
  ],
  "AEROFLEX": [
   "Confirmed",
   "The company reports liquid cooling revenue in H1 FY27. Check repeat orders and margins.",
   "https://www.aeroflexindia.com/uploads/topics/bfce073f-8cf6-4b59-97ad-352446c6e5db.pdf#page=2"
  ],
  "TONBO": [
   "Confirmed",
   "Supplies thermal imaging and targeting systems. The sensor link is direct.",
   "https://tonboimaging.com/defense/"
  ],
  "ASTRAMICRO": [
   "Confirmed",
   "Disclosed radar production and development orders. Track deliveries and collections.",
   "https://astramwp.com/wp-content/uploads/2026/11/Investor-Presentation.pdf#page=6"
  ],
  "CENTUM": [
   "Confirmed",
   "Manufactures radar transmit/receive modules and RF amplifiers. Check the sales mix.",
   "https://www.centumelectronics.com/our-sectors/defence/"
  ]
 },
 "ipos": [
  [
   "INOX Air Products",
   "Industrial gases",
   "DRHP filed",
   "SEBI published an addendum to the draft prospectus in December 2026.",
   "Watch for the RHP, issue dates and price band.",
   "SEBI · Addendum",
   "https://www.sebi.gov.in/filings/public-issues/dec-2026/inox-air-products-limited-addendum-to-drhp_106339.html"
  ],
  [
   "Chara Technologies",
   "Intelligent Electric Drive Systems",
   "Private watch",
   "Electric motor technology for mobility and industrial applications. No IPO filing verified.",
   "Look for an issuer announcement or a public filing.",
   "Company profile",
   "https://www.chara.co.in/about-us"
  ]
 ]
};
// Dhanvarsha — The Satellite
const escapeText = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');

// PVM v1, observation only. Publish a new ISO Thursday + quarter and frozen inputs each week.
// c = 14 weekly closes oldest first including Thursday. h = highest high of 13 completed weeks.
// base = previous EMA10, EMA21, Wilder gain and loss (14). vol = ten prior comparable
// four-session share volumes then current. days = current daily volumes. a = FY24..26
// EBIT, tax %, equity, debt, liquid investments. q overrides quarterly series for exceptions.
// For partial windows h is a lower bound and limit a conservative closing price ceiling.
// Only trusted releases can populate D1. No public data mutation or broker endpoints.
function pvmSignal(d,price,rv){
 const [fast,slow,g,l]=d.base,chg=price-d.c.at(-2);
 const avg=(v,n)=>v+2*(price-v)/(n+1);
 const e10=avg(fast,10),e21=avg(slow,21);
 const ratio=(a,b)=>a+b?100*a/(a+b):50;
 const r0=ratio(g,l),rsi=ratio(13*g+Math.max(0,chg),13*l+Math.max(0,-chg));
 const p=price>=.95*d.h&&price>e10&&e10>e21&&e10>fast&&e21>slow;
 return {e10,e21,r0,rsi,rv,ret:100*(price/d.c[0]-1),flags:[p,rv>=1.5,rsi>60&&rsi>r0]};
}
function pvmEconomics(h,a){
 const out={};
 if(h&&[2,3,6,7].every(i=>h[i])){
  const base=h[2][0]+h[3][0];
  if(base>0)out.e1=100*((h[6][0]+h[7][0])/base-1);
  out.e2=h[6][1]+h[7][1]-h[2][1]-h[3][1];
 }
 for(const i of [1,2]){
  const [x,y]=[i-1,i].map(j=>a.map(row=>row[j]));
  if(![x,y].every(z=>z.every(Number.isFinite)&&z[1]>=0&&z[1]<=100))continue;
  const cap=z=>z[2]+z[3]-z[4],net=z=>z[0]*(1-z[1]/100);
  const diff=cap(y)-cap(x);
  if(cap(x)>0&&diff>=.05*cap(x))out[i===1?'prior':'e3']=100*(net(y)-net(x))/diff;
 }
 return out;
}
function scanWeek(w,b){
 const rows=[];
 for(const x of b.all){
  const t=x.ticker;
  if(!x.timing&&!(x.stage===4&&w.exceptions.includes(t)))continue;
  const d=w.inputs[t];
  const row={t,name:x.name,theme:b.rows.filter(r=>r[4].some(c=>c[0]===t)&&[1,2].includes(b.reviews[r[1]]?.[0])).map(r=>r[1]).join(' / ')||x.theme,stage:x.stage};
  rows.push(row);
  if(!d)continue;
  Object.assign(row,pvmEconomics(d.q||b.history[t],d.a),{close:d.c.at(-1),high:d.h});
  if(!d.base){
   if((row.close??d.limit??Infinity)<.95*d.h)row.flags=[false,null,null];
   continue;
  }
  if(d.c.length!==14||d.vol.length!==11||d.days.length!==4||d.vol.at(-1)!==d.days.reduce((a,z)=>a+z,0))throw Error('Invalid PVM input '+t);
  const mean=d.vol.slice(0,10).reduce((a,z)=>a+z,0)/10;
  if(mean>0&&row.close>0)Object.assign(row,pvmSignal(d,row.close,d.vol[10]/mean),{peak:100*Math.max(...d.days)/d.vol[10]});
 }
 const top=rows.filter(x=>x.flags?.every(Boolean)).sort((a,b)=>b.ret-a.ret||a.t.localeCompare(b.t)).slice(0,10);
 top.forEach((x,i)=>x.rank=i+1);
 return {...w,rows,top:top.map(x=>x.t)};
}
const weekRelease={date:'2026-12-31',quarter:'2027Q4',version:'pvm-1',exceptions:['ZENTEC'],inputs:{"SEDEMAC":{"c":[3432.8,3229.8,3246.9,3035.2,3119.1,3105.3,3129.1,3074.7,3257.6,3344.4,3405.4,3638.1,3665.9,3754.7],"h":3806.8,"a":[[441.06,825.9,1573],[18.34,30.5,31.03],[1615,3034,4492],[956.34,643.5,724.4],[73.14,254.1,99.9]],"base":[3360.701535747247,3150.103385997339,82.38306370570119,30.728078329397672],"vol":[553679,413335,734776,199642,252557,438741,641637,287744,547265,594351,857554],"days":[130479,493371,144881,88823]},
"INDNIPPON":{"c":[1076.5],"h":1358.3,"a":[[521.3,733.5,1007],[21.75,20.06,23.81],[6233,7112,8213],[29.4,21.1,19],[1994,1693,1678]],"source":"https://stockanalysis.com/quote/nse/INDNIPPON/history/","limit":null,"ref":null},
"SONACOMS":{"c":[805,783.3,800,752.85,890.5,908.5,919,892.5,879,958.5,982.6,984.2,973.95,1034],"h":1013.4,"a":[[6823,7125,7935],[22.87,24.88,25.24],[28001,56447,61322],[4121,2022,4423],[3058,26293,12289]],"base":[921.1237889691192,855.1500947460316,19.308237228936633,7.778422977877504],"vol":[7221794,30769860,13401628,5451725,5928483,10744144,11011964,5488118,9284376,5158531,13411158],"days":[4006749,2067793,5605082,1731534]},
"UNOMINDA":{"c":[1111,1108,1108,1057,1082.5,1316.7,1388,1380,1354,1409,1436,1377,1335,1420],"h":1475.7,"a":[[10590,12554,15450],[22.41,21.89,20.56],[52650,61134,72605],[17063,24729,27401],[2684,2071,3607]],"base":[1328.1381900073704,1273.7627606406495,27.258223765365962,21.85188075200384],"vol":[1490141,2018672,10766542,6368091,4921257,2627647,5083854,2514755,3490156,2182774,4899147],"days":[1366821,1349586,1513725,669015]},
"MINDACORP":{"c":[667.35,636.3,649.85,600.65,632.45,708.25,736.15,749.3,711.55,707.3,723.8,829.4,815.9,816.2],"h":835.1,"a":[[3515,3728,4939],[26.8,27.4,22.88],[19806,22022,26585],[5352,16095,14715],[4578,881,1384]],"base":[741.4608762051251,708.188905150738,18.13105332360653,9.060701142527432],"vol":[1032565,1139854,3348622,973672,1204900,740375,997106,975669,11584822,1184876,1304555],"days":[175097,278435,594439,256584]},
"GREAVESCOT":{"c":[225.98,207.22,204.3,183.52,199.4,206.61,225.97,268.31,322.69,345.15,342.35,379.35,371.15,361.95],"h":399.7,"a":[[71,331.6,1311],[null,108.66,69.29],[16742,15853,15140],[807.5,812.4,3944],[4782,5463,6228]],"base":[306.5693495525317,265.06950026022633,13.133374942956095,4.131074475971963],"vol":[3554405,6320058,5840897,9427158,57103292,90501655,28207294,10744856,15218206,12224299,5659403],"days":[1767989,1255990,1508579,1126845]},
"TVSMOTOR":{"c":[4021,3866.8,4095.1,3980.2,4195.2,4479.6,4495,4590,4526.5,4375,4480,4350.3,4240,4328.1],"h":4636.1,"a":[[46150,56609,70928],[34.26,32.96,33.91],[75111,94423,107129],[260057,286087,327910],[25439,46390,44655]],"base":[4337.220033125244,4223.273955549541,64.34413995450281,59.36497951303121],"vol":[2319534,4350089,2618171,3487402,4261589,2395673,4628280,2607221,4359133,1943348,3466119],"days":[323188,642245,1794590,706096]},
"BAJAJ_AUTO":{"c":[10045,9778,10405,10072,10350,10910,10850,10765,10485,10027,10450,10351,10385,10840],"h":11270,"a":[[98204,115397,144431],[23.23,28.35,24.2],[289624,351888,402204],[17859,92551,226650],[63394,92012,108031]],"base":[10479.782794157227,10564.36783824427,132.33989740697578,145.17103030580526],"vol":[743084,1763919,1649343,1438430,1233025,1668458,2153412,1596530,1770912,802839,1648554],"days":[209970,319064,569798,549722]},
"M&M":{"c":[2860,2796.2,2920.9,2861.2,2840.3,3267.8,3333,3545,3450,3385,3480,3462,3442,3480.3],"h":3570,"a":[[222433,266461,340315],[23.21,26.24,26.06],[775093,890980,1094910],[1090029,1295212,1371686],[250778,418725,513404]],"base":[3344.081787428958,3266.139400333783,53.588331552509096,40.89640709463509],"vol":[8621841,6816069,17745369,12480396,10159420,9519662,9772235,6131707,7983554,4963868,5635539],"days":[1206599,1221857,1749806,1457277]},
"AEGISLOG":{"c":[1401.1,1388.9,1366.7,1247.2,1096.7,1173.3,1224.4,1184.8,1297.9,1399.5,1398.2,1468.6,1576.6,1660.6],"h":1593.5,"a":[[7877,9529,12866],[21.95,20.37,22.79],[44619,57215,87843],[26654,46060,41499],[15263,28076,44139]],"base":[1376.3999592646333,1298.6573718420996,47.51722887531902,23.126502103132943],"vol":[2227572,6344288,16680095,5042344,2050557,3016900,5450640,1928480,2357404,4505394,4333693],"days":[949856,808939,1752708,822190]},
"AEGISVOPAK":{"c":[290.75,284.8,276,242.7,220.95,264.75,285.93,290.33,284.47,301.3,312.2,312.35,318.9,311.75],"h":332.85,"a":[[2892,4311,4958],[28.49,15.28,15.88],[9972,14939,44185],[32729,40178,37309],[1056,7213,3024]],"base":[295.7208065211461,282.22246373112137,8.381375723767079,5.256090007037164],"vol":[3385995,3443127,2461466,5209386,1909365,1169170,3863971,3851308,2310516,7974469,3284405],"days":[1656301,442637,623912,561555]},
"PETRONET":{"c":[285.5,291.5,293,286.3,289.5,314.5,324.05,329.15,322.35,345,345,340.05,339.9,336.95],"h":353.4,"a":[[44745,47776,46996],[25.05,25.35,25.15],[174101,198775,222848],[30081,26566,23415],[17234,7811,18593]],"base":[326.5038330786415,311.584179706433,4.589184119957146,2.073009522555576],"vol":[9470649,8666761,19014651,22129782,9331528,7938929,15280654,13152334,11298132,7692821,13020384],"days":[1420017,1684173,6981707,2934487]},
"LINDEINDIA":{"c":[6247.5,5996,6184.5,5723.5,5651.5,6759.5,6850.5,6572,6983,6588.5,6402,6252,6126.5,5858],"h":7099,"a":[[5035,5506,6795],[25.01,25.86,25.16],[34684,38199,42665],[206.9,423.71,789.16],[9788,1454,1104]],"base":[6390.771243882585,6461.451116535651,109.34060668539087,135.42418950948263],"vol":[70126,58489,284865,118455,92109,324088,74138,99427,36285,68983,116756],"days":[25948,5311,65459,20038]},
"INOXINDIA":{"c":[2168.3,2056.9,1987.7,1863.8,1860.2,1927.4,1961.9,2120.7,2139.3,2310.2,2339,2675.4,2686.8,2658.8],"h":2783.9,"a":[[2346,2604,2999],[23.96,24.39,24.57],[6491,8737,11176],[161.46,432.49,810.4],[2515,2863,3129]],"base":[2310.7814111934813,2139.600604468732,65.68607886965285,17.87957924715656],"vol":[705796,400487,543638,392073,5031235,546927,864586,800440,5051252,1648014,673646],"days":[130094,103764,291037,148751]},
"ASTRAMICRO":{"c":[1624.5,1652.9,1625.2,1485,1514.7,1606.6,1703.5,1642.7,1666.9,1727.5,1784.4,1795.6,1892.5,1870.7],"h":1903.1,"a":[[1671,2346,2905],[23.86,24.65,26],[9662,10985,13146],[2376,4235,2877],[1263,883.39,2425]],"base":[1732.639889584855,1666.1622108187153,38.823686396506936,18.49987890679292],"vol":[1178224,1209216,938897,4097632,1324327,720339,1542544,2331535,1693913,4217404,2045045],"days":[568886,517985,697303,260871]},
"DATAPATTNS":{"c":[4251.3,4084.8,4072,3792.2,3800,3704,4268,4215,4336.9,4409.9,4693,5095,5225.6,5075],"h":5390,"a":[[2055,2611,3510],[24.98,24.9,25.35],[13242,15082,17360],[35,61.7,52.7],[6549,4529,4227]],"base":[4586.352596988535,4400.401545306581,132.80536559338756,62.084729053368655],"vol":[1215903,2791764,1796435,6992815,1195882,2633945,2866919,9062542,7318723,4777438,2682166],"days":[775771,581149,684475,640771]},
"TONBO":{"c":[1756.5],"h":2047,"a":[[992.44,1134,734.29],[27.51,26.7,27.27],[2301,4901,5532],[1054,880.51,1248],[1157,1019,386.32]],"source":"https://marketscreen.in/data/ohlcv/TONBO/adjusted/","limit":null,"ref":null},
"CENTUM":{"c":[4701.7,4076.7,4026.2,3826.7,3993,4203.2,4481.1,4374.5,3991.5,4184.8,4316.1,5264.5,5343.4,5095.5],"h":5472.2,"a":[[498.99,838.25,1272],[134.97,24.17,12.31],[1967,3943,3251],[2419,1873,1235],[481.21,677.64,379.12]],"base":[4555.680438533159,4235.615790534888,169.9283376117578,72.94327766176609],"vol":[261977,191678,296663,261730,328336,484897,210441,2242975,875843,556562,279427],"days":[63157,64182,90581,61507]},
"PARAS":{"c":[1276,1267.9,1298.9,1177.2,1249.7,1249.1,1293.3,1249.5,1302.6,1533.5,1530.6,1487.4,1577,1481.7],"h":1662,"a":[[380.06,831.11,1039],[25.77,26.45,23.98],[4433,6366,7252],[658.04,240.23,270.55],[29.82,344.72,253.51]],"base":[1420.1645121382924,1335.1054540379614,43.00018360613641,21.11175156806762],"vol":[2652191,6037202,2641687,1929005,1187703,2206405,6775450,11100379,5327905,10493632,2988441],"days":[709049,704486,892518,682388]},
"IDEAFORGE":{"c":[735,668.6,730.55,646.55,628.5,684.05,708.4,692.9,789.2,892.95,922.5,862.3,904.5,820.5],"h":950.9,"a":[[341.74,-820.51,-382.54],[25.87,null,null],[6606,6087,5990],[144.91,164.73,837.11],[3609,1816,1069]],"base":[816.6274100915077,780.9251304133877,28.47210455842777,17.9466766730591],"vol":[829652,1239405,2700041,1315024,794440,2089504,3317099,2587481,2269568,2456681,1737095],"days":[915612,308322,339323,173838]},
"CYIENT":{"c":[1104.6,1158.8,1194.5,1233,1134.9,1132,1104.9,1155.5,1156.9,1332.1,1438.4,1471.3,1474.2,1433.9],"h":1543,"a":[[10361,8761,6600],[23.48,25.91,28.16],[45569,57604,61633],[8091,5148,4640],[5664,12370,16679]],"base":[1299.5067298373754,1186.7856789818807,34.88797744370989,10.481335401479415],"vol":[21113120,4413785,1383090,1846801,1392621,1170060,7484696,3957856,2203318,2406091,5130218],"days":[2765785,1405346,626904,332183]},
"KAYNES":{"c":[3399,3264,3281,3187.9,3131,3263,3430,2910,2725,2747,2696.6,2624.9,2709,2311],"h":3707.2,"a":[[2291,3671,4722],[20.85,21.04,27.84],[24885,28442,47625],[3225,9030,9129],[15194,10467,7957]],"base":[2910.107155337737,3132.13946536431,54.0008307584418,93.44838922528784],"vol":[2359659,5253518,1608931,2194590,17323730,5034091,6356307,2806481,1946894,4180453,8229704],"days":[673089,1359067,4817003,1380545]},
"AMBER":{"c":[6500,6445,6668,6004.5,5865,6354,6772,6740.5,6769,6750,6804.5,6515,6342,6100],"h":7195,"a":[[3057,5429,6367],[27.11,32.12,32.69],[21162,23103,58016],[15389,20588,27016],[7977,10443,13270]],"base":[6606.829934443856,6777.491164371725,103.11669460640324,140.73096875051155],"vol":[542362,723120,715234,3868244,2684175,1011108,630141,1162798,596702,466845,489360],"days":[120195,96861,135047,137257]},
"BCCFUBA":{"c":[null],"h":328.8,"a":[[37.79,58.32,99.52],[null,28.5,28.16],[null,null,null],[null,null,null],[null,null,null]],"source":"https://stockanalysis.com/quote/bom/517246/history/","limit":232,"ref":"https://rupeezy.in/stocks/bcc-fuba-india-ltd","bom":"517246"},
"AEROFLEX":{"c":[521.35,520.5,525.8,451.3,536.4,504.5,507.4,473.05,484.65,505.5,469.4,501.15,531.1,499.4],"h":613.7,"a":[[560.27,679.63,736.85],[27.1,24.93,25.05],[2931,3424,4473],[1.21,5.84,88.94],[1057,267.5,696.5]],"base":[501.4630905517554,486.4942918796335,16.286805419035463,11.743076201684142],"vol":[11008545,43436863,18761486,7296774,4729963,5032877,4843163,3808621,3456787,20482841,4450306],"days":[1378803,874813,1300119,896571]},
"ASMTEC":{"c":[6852.35],"h":7748.8,"a":[[-25.06,399.11,877.83],[null,26.56,27.77],[1360,1651,3070],[824.13,862.58,1277],[836.52,245.71,958.56]],"source":"https://stockanalysis.com/quote/bom/526433/history/","limit":null,"ref":null,"bom":"526433"},
"MILLWORKS":{"c":[null],"h":1100,"a":[[26.84,77.05,491.31],[17.85,29.61,26.18],[23.3,241.18,824.82],[45.66,94.29,170.18],[0.38,6.18,13.52]],"source":"https://stockanalysis.com/quote/bom/544826/history/","limit":715.4,"ref":"https://www.plenitude.co.in/pages/millworks-share-price","bom":"544826"},
"UNIMECH":{"c":[1773,1734.8,1791.3,1560.1,1579.4,1809.4,1937.8,1782.2,1848.9,1902.7,1896.2,2006.9,2001.7,1935.9],"h":2126,"a":[[748.78,824.44,488.54],[24.01,18.04,20.92],[1086,6689,7374],[298.96,843.04,1267],[311.27,5133,5910]],"base":[1859.9698023440092,1701.8580769243674,51.296612706521884,22.65575631591751],"vol":[885936,1522299,891032,1235468,555766,481092,561287,708753,1098388,695815,440101],"days":[82175,75105,196930,85891]},
"MTARTECH":{"c":[7797,7781.5,7054.5,6460,6838,5720.5,6056.5,5614.5,5800.5,7019,7118.5,7177.5,7366.5,7188],"h":8186.5,"a":[[895.39,885.99,1362],[23.17,26.11,25.46],[6763,7289,8226],[1909,1936,4511],[306.73,22.89,2185]],"base":[6816.997555471921,6700.694445767472,236.72880197820993,173.02766234786432],"vol":[797691,1086649,1715618,1311253,657144,792034,3487795,1002749,923617,568517,682665],"days":[99582,99413,391793,91877]},
"HAPPYFORGE":{"c":[2003.7,1922.6,1866,1762,1748.2,1863.7,1955.8,1801.4,1794.7,1911.7,1862.6,1849.8,1789.6,1734.3],"h":2107,"a":[[3231,3300,3823],[25.09,25.62,24.96],[16125,18495,21281],[1433,2280,3296],[1217,1400,4056]],"base":[1856.018690848369,1838.6707938205052,34.40204138345907,35.594102112558424],"vol":[269713,418268,676411,1545126,3670762,579471,941688,959347,764088,696014,756981],"days":[87340,80519,141081,448041]},
"CRAFTSMAN":{"c":[10266,10183,10960,10488,10271,10575,11077,11723,12005,12164,13606,13348,13258,14001],"h":13830,"a":[[6047,4878,7968],[24.14,25.51,28.13],[17517,28567,32641],[17574,23596,36235],[727.4,1204,1582]],"base":[12211.257992384437,11354.140211327252,292.3353700990139,121.39892841324999],"vol":[181416,400204,157743,129973,163216,214339,187174,77294,213074,120703,218443],"days":[17310,22904,137722,40507]},
"BHARATFORG":{"c":[1875,1816.9,1835,1711.2,1720,1738.8,1750.5,1750,1771,1804,1902,1914.4,1840.9,1829.4],"h":2049,"a":[[17249,18485,19473],[36.75,37.27,34.66],[71653,92206,95568],[79475,67072,73086],[27017,20984,23855]],"base":[1839.5838368581287,1865.4601955878566,23.841230536374304,25.440597051991585],"vol":[3383581,5105128,7992408,5221761,5458720,4183247,6557228,16543241,3947785,2655930,6436825],"days":[1124558,753087,3942728,616452]},
"PTCIL":{"c":[22025,24535,24680,23455,23945,24415,24365,24120,25460,27625,24950,26570,25465,25670],"h":27890,"a":[[573.25,548.01,930.83],[22.04,22.05,20],[6456,13867,15071],[1819,608.34,2613],[1879,3923,2037]],"base":[25061.821428833344,23541.86902032635,603.871430252685,405.8492856608658],"vol":[139393,64604,47038,69358,73949,97089,129810,300568,128451,98714,98213],"days":[12698,10392,60295,14828]},
"INVPRECQ":{"c":[1374.8],"h":1594.25,"a":[[174.94,143.89,223.75],[32.1,27.69,30.43],[null,null,null],[null,null,null],[null,null,null]],"source":"https://stockanalysis.com/quote/bom/504786/history/","limit":null,"ref":null,"bom":"504786"},
"SANSERA":{"c":[4276.6,4124.7,4120.7,3978,4111.6,4414.3,4708.4,4798.4,4742.2,5100.1,5404.1,5263.6,5393.2,5486.9],"h":5500,"a":[[3309,3410,4273],[26.82,25.72,24.36],[13633,27676,31075],[8907,4056,5901],[602.38,4266,3956]],"base":[4901.555577126506,4432.4410048637,133.4234539305796,42.66648655366753],"vol":[891082,641719,734274,1290679,676447,469506,946305,825207,1466137,697711,1832614],"days":[74789,74619,1385387,297819]},
"PACEDIGITK":{"c":[167.35,165.13,162.52,138.25,139.65,161.58,157.65,165.36,168.22,164.25,164.37,170.47,168.48,155.57],"h":182,"a":[[3975,4819,4663],[25.06,27.3,28.46],[5672,12090,22522],[4937,1615,9810],[957.49,783.54,3149]],"base":[164.91325338806257,167.33662979053062,3.2472727932866223,3.346833092886783],"vol":[3292462,2951856,11618917,1834253,19279673,4263303,1650443,4074998,6997578,3789331,2401931],"days":[916334,252230,533875,699492]},
"KABRAEXTRU":{"c":[765.3,795.9,808.75,678.85,695.15,755.1,704.85,720.2,712.3,813.55,797.2,775.65,773.65,756.5],"h":888.7,"a":[[453.43,359.97,4.08],[23.75,19.11,null],[4519,4624,4415],[855.68,1284,1452],[838.36,636.92,280.01]],"base":[750.1454930117974,674.2600636524629,25.687812768001493,14.846959925415616],"vol":[457893,197552,184678,125531,123180,158025,207070,231727,146091,167346,69195],"days":[24455,10698,24255,9787]},
"HARSHA":{"c":[474.5,441.95,445.45,404.45,414.15,460.95,461,442.6,425.75,429,429.15,445.8,509.8,528.65],"h":520,"a":[[1326,1347,1950],[26.08,34.18,27.9],[11753,12541,14017],[1767,2005,3722],[2929,3349,2897]],"base":[450.7797982335895,440.3765932385226,11.854642279515096,6.223322336638669],"vol":[290206,244730,802763,229616,344420,306730,174311,156477,337317,22931243,9079482],"days":[7412090,755950,460965,450477]},
"NRBBEARING":{"c":[542.6,524.95,490.2,439.2,447.75,445.7,426.05,427.45,436.7,478.2,502.8,531.55,512.95,525.65],"h":559.9,"a":[[1362,1542,1775],[23.54,27.36,25.01],[8760,9365,9830],[1784,1872,1539],[793,881.4,666.5]],"base":[484.43099453301335,465.6836751529489,12.307672112788909,7.781970612734392],"vol":[1923810,908671,2482266,1083498,813189,887501,3739809,2036597,1630576,878636,1324513],"days":[515297,254235,287361,267620]},
"ROLEXRINGS":{"c":[196.36,169.14,173.14,155.03,162.54,212.16,213.34,193.81,188.9,185.41,199.39,204.11,189.25,189.97],"h":220,"a":[[2303,2006,1935],[25.59,16.22,25.85],[8982,10721,12136],[180.65,141.48,null],[1363,3290,3674]],"base":[190.92048810886587,181.5483155960784,5.911729433405666,4.993790570300839],"vol":[5382568,7192863,32342850,12724380,5566197,4596480,7517247,13045983,12046533,6239155,7568307],"days":[1723565,1462397,2371549,2010796]},
"ZENTEC":{"c":[1576.1,1528.8,1655.6,1493.8,1588.4,1720.3,1743.7,1680.9,1793.2,1934.4,1993.9,1860.1,1895.8,1827.8],"h":2124,"a":[[1733,3606,2229],[30.43,26.29,26.54],[4663,17359,19491],[60.34,777.04,185.17],[367.09,8394,7125]],"base":[1814.9847728693876,1758.7916960204855,48.55771306363773,36.33440771013526],"vol":[953678,815277,6577822,981388,767028,1468037,3950658,9642589,1659444,2683863,1068421],"days":[209123,208984,350285,300029],"q":[null,null,[174,64],[178,65],null,null,[142,38],[345,131]]}}};
async function weeklyArchive(db,history){
 const w=weekRelease;
 const read=async()=> (await db.prepare('SELECT week,snapshot FROM dv_pvm_week WHERE week<=? ORDER BY week DESC').bind(w.date).all()).results;
 let rows;
 try{rows=await read()}catch(e){
  if(!/no such table/i.test(String(e)+String(e.cause)))throw e;
  await db.prepare('CREATE TABLE IF NOT EXISTS dv_pvm_week(week TEXT PRIMARY KEY,quarter TEXT NOT NULL,version TEXT NOT NULL,snapshot TEXT NOT NULL CHECK(json_valid(snapshot)),saved_at TEXT DEFAULT CURRENT_TIMESTAMP)').run();
  rows=await read();
 }
 if(!rows.some(r=>r.week===w.date)){
  const result=scanWeek(w,history.find(b=>b.id===w.quarter));
  await db.prepare('INSERT OR IGNORE INTO dv_pvm_week(week,quarter,version,snapshot) VALUES (?,?,?,?)').bind(w.date,w.quarter,w.version,JSON.stringify(result)).run();
  rows=await read();
 }
 if(!rows.some(r=>r.week===w.date))throw Error('Weekly snapshot missing');
 return rows.map(r=>JSON.parse(r.snapshot));
}

// Add IT to the research views only. Keep frozen D1 rankings and weekly inputs intact.
const itResearch={
 "data": [
  [
   "AI GPU Cloud Infrastructure",
   "GPU cloud",
   "4",
   "On-demand computing for AI training and inference",
   "E2E revenue rose 411% YoY in Q2 FY27. Installed capacity alone cannot establish returns.",
   "Track billed hours and cash returns after hardware replacement.",
   "14",
   [
    [
     "E2E",
     "E2E Networks",
     "GPU cloud",
     "Rents accelerated computing capacity.",
     "Check revenue per GPU and renewal pricing. Standalone results.",
     "g"
    ],
    [
     "ESDS",
     "ESDS Software Solution",
     "Cloud operator",
     "Sells managed cloud services.",
     "Sydney GPU service began 1 Jan 2027, after the earnings window. Only five quarters available.",
     "ee"
    ],
    [
     "YOTTA",
     "Yotta Data Services",
     "Private",
     "Provides data centres and GPU services.",
     "Compare contract duration with hardware replacement cycles.",
     "yo"
    ],
    [
     "NXTGEN",
     "NxtGen",
     "Private",
     "Provides enterprise cloud computing.",
     "IndiaAI provider. Verify billed usage and contract economics.",
     "ney"
    ]
   ]
  ],
  [
   "Alternative Investment Fund Technology & Administration",
   "AIF administration",
   "4",
   "Fund accounting, investor records and reporting",
   "CAMS Alternatives grew revenue 22% YoY with 54 new mandates in Q2 FY27.",
   "Track administration revenue per active fund.",
   "20",
   [
    [
     "KFINTECH",
     "KFin Technologies",
     "Fund services",
     "Runs investor administration platforms.",
     "Check conversion of new AIF mandates into recurring fees.",
     "k"
    ],
    [
     "CAMS",
     "CAMS",
     "Fund services",
     "Processes investment records for fund managers.",
     "Monitor alternatives separately from mutual fund servicing.",
     "cam"
    ],
    [
     "ORBIS",
     "Orbis Financial",
     "Private",
     "Provides fund administration and custody.",
     "AIF accounting is part of a wider securities services business.",
     "orb"
    ]
   ]
  ],
  [
   "AI-enabled Healthcare Revenue Cycle Management",
   "Healthcare RCM",
   "3",
   "Eligibility, claims, billing and collections",
   "Firstsource is adding voice automation to patient access. IKS growth includes TruBridge.",
   "Check denial rates, collections and organic profit per employee.",
   "18",
   [
    [
     "IKS",
     "IKS Health",
     "Provider workflows",
     "Provides healthcare administration technology.",
     "Separate TruBridge acquisition effects from organic adoption.",
     "ik"
    ],
    [
     "FSL",
     "Firstsource Solutions",
     "Revenue cycle services",
     "Manages patient access and billing.",
     "Track voice AI deployment and cost per claim.",
     "fs"
    ],
    [
     "SAGILITY",
     "Sagility India",
     "Adjacent exposure",
     "Serves healthcare payers and providers.",
     "Provider services are a minority of sales. AI revenue remains unverified.",
     "sg"
    ]
   ]
  ],
  [
   "Enterprise AI & Decision Intelligence",
   "Enterprise AI",
   "3",
   "Predictive models in enterprise workflows",
   "Fractal reported 19.8% revenue growth and 10.3% at constant currency in Q2 FY27.",
   "Check paid production deployments and repeat revenue beyond pilots.",
   "16",
   [
    [
     "FRACTAL",
     "Fractal Analytics",
     "Decision intelligence",
     "Builds enterprise AI applications.",
     "Track recurring platform sales and client expansion.",
     "f"
    ],
    [
     "PERSISTENT",
     "Persistent Systems",
     "AI engineering",
     "Integrates cloud and AI into enterprise systems.",
     "Look for reusable software and operating leverage.",
     "pers"
    ],
    [
     "COFORGE",
     "Coforge",
     "AI implementation",
     "Builds governed AI platforms.",
     "Separate deployment wins from acquisition effects.",
     "co"
    ]
   ]
  ],
  [
   "Software-Defined Vehicle Engineering",
   "Vehicle software",
   "3",
   "Embedded software and safety-critical validation",
   "KPIT won $213m in engagements in Q2 FY27 while constant-currency revenue grew 0.2% YoY.",
   "Track production launches and conversion of contracts into revenue.",
   "17",
   [
    [
     "KPITTECH",
     "KPIT Technologies",
     "Mobility engineering",
     "Integrates vehicle software.",
     "Monitor order conversion and constant-currency sales.",
     "kp"
    ],
    [
     "TATAELXSI",
     "Tata Elxsi",
     "Validation systems",
     "Offers embedded engineering and product design.",
     "AVENIR supports vehicle software development and testing. Standalone results.",
     "ved"
    ],
    [
     "TATATECH",
     "Tata Technologies",
     "Automotive engineering",
     "Provides vehicle product development.",
     "Track deployments of safety-critical embedded software.",
     "te"
    ]
   ]
  ]
 ],
 "urls": {
  "g": "https://e2e-mainsite-ui.objectstore.e2enetworks.net/Company-Information/press-release/2026/Press_Release_16-10-2026.pdf#page=2",
  "ee": "https://nsearchives.nseindia.in/corporate/ESDS_01012027084657_ESDS_Commencement_Commercial_Operations_BSE_NSE.pdf#page=1",
  "yo": "https://www.crisilratings.com/mnt/winshare/Ratings/RatingList/RatingDocs/YottaAICloudAndDataCentresPrivateLimited_July%2029_%202026_RR_400745.html",
  "ney": "https://www.compute.indiaai.gov.in/login",
  "k": "https://nsearchives.nseindia.in/corporate/KFINTECHNSE_26102026203237_Intimation.pdf#page=8",
  "cam": "https://digital.camsonline.com/cams/documents/analyst_meet/CAMS%20Earnings%20Presentation%20Q2%20FY%2727_opt.pdf#page=7",
  "orb": "https://orbisfinancial.in/fund-accounting/",
  "ik": "https://nsearchives.nseindia.com/corporate/IKS2006_05112026221504_20261105PressReleaseSEUpload.pdf#page=2",
  "fs": "https://www.firstsource.com/newsroom/press-releases/firstsource-and-prosper-ai-partner-to-enhance-healthcare-rcm-with-voice-ai",
  "sg": "https://nsearchives.nseindia.in/corporate/SAGILITY_22102026182936_IntimationInvestorPresentationsigned.pdf#page=5",
  "f": "https://fractal.ai/docs/Investor-Relations/Financial-Statements-and-Annual-Reports/2027/Q2/Fractal-Financial-Handbook-Q2-27.pdf#page=2",
  "pers": "https://www.persistent.com/wp-content/uploads/2026/12/160-FS-Consolidated-Financial-Data-for-quarter-and-half-year-ended-15-Oct-2026.pdf#page=23",
  "co": "https://investors.coforge.com/hubfs/Coforge-Limited-Earnings-Call-Transcript-Q2FY27-October-23-2026.pdf#page=7",
  "kp": "https://www.kpit.com/investor-overview/",
  "ved": "https://www.tataelxsi.com/platforms/tata-elxsi-avenir-sdv-product-suite",
  "te": "https://ttlwebassets.tatatechnologies.com/app/uploads/2024/01/Press-Release-TTL-and-WITTENSTEIN-High-Integrity-Systems-announce-strategic-partnership-to-advance-SDV-development.pdf#page=2"
 },
 "history": {
  "E2E": [
   [
    42,
    25
   ],
   [
    33,
    13
   ],
   [
    36,
    11
   ],
   [
    44,
    18
   ],
   [
    70,
    40
   ],
   [
    96,
    58
   ],
   [
    157,
    118
   ],
   [
    224,
    171
   ]
  ],
  "ESDS": [
   null,
   null,
   [
    125,
    52
   ],
   [
    94,
    49
   ],
   null,
   [
    168,
    103
   ],
   [
    134,
    56
   ],
   [
    138,
    58
   ]
  ],
  "KFINTECH": [
   [
    290,
    131
   ],
   [
    283,
    122
   ],
   [
    274,
    114
   ],
   [
    309,
    136
   ],
   [
    371,
    152
   ],
   [
    347,
    128
   ],
   [
    357,
    122
   ],
   [
    402,
    161
   ]
  ],
  "CAMS": [
   [
    370,
    173
   ],
   [
    356,
    159
   ],
   [
    354,
    154
   ],
   [
    377,
    168
   ],
   [
    390,
    179
   ],
   [
    395,
    183
   ],
   [
    395,
    182
   ],
   [
    414,
    190
   ]
  ],
  "IKS": [
   [
    657,
    181
   ],
   [
    724,
    226
   ],
   [
    740,
    238
   ],
   [
    781,
    270
   ],
   [
    815,
    279
   ],
   [
    858,
    295
   ],
   [
    894,
    290
   ],
   [
    1592,
    442
   ]
  ],
  "FSL": [
   [
    2102,
    318
   ],
   [
    2161,
    333
   ],
   [
    2218,
    347
   ],
   [
    2312,
    376
   ],
   [
    2443,
    403
   ],
   [
    2583,
    430
   ],
   [
    2725,
    451
   ],
   [
    2826,
    471
   ]
  ],
  "SAGILITY": [
   [
    1453,
    392
   ],
   [
    1568,
    373
   ],
   [
    1539,
    346
   ],
   [
    1658,
    415
   ],
   [
    1971,
    511
   ],
   [
    2024,
    485
   ],
   [
    1963,
    438
   ],
   [
    2032,
    512
   ]
  ],
  "FRACTAL": [
   [
    707,
    86
   ],
   [
    758,
    122
   ],
   [
    760,
    80
   ],
   [
    798,
    75
   ],
   [
    854,
    110
   ],
   [
    886,
    173
   ],
   [
    912,
    120
   ],
   [
    956,
    127
   ]
  ],
  "PERSISTENT": [
   [
    3062,
    538
   ],
   [
    3242,
    584
   ],
   [
    3334,
    612
   ],
   [
    3581,
    683
   ],
   [
    3778,
    733
   ],
   [
    4056,
    768
   ],
   [
    4303,
    697
   ],
   [
    4664,
    633
   ]
  ],
  "COFORGE": [
   [
    3258,
    435
   ],
   [
    3422,
    527
   ],
   [
    3704,
    577
   ],
   [
    4016,
    759
   ],
   [
    4232,
    723
   ],
   [
    4450,
    876
   ],
   [
    5528,
    1058
   ],
   [
    6171,
    1223
   ]
  ],
  "KPITTECH": [
   [
    1478,
    306
   ],
   [
    1528,
    323
   ],
   [
    1539,
    295
   ],
   [
    1588,
    298
   ],
   [
    1617,
    311
   ],
   [
    1711,
    317
   ],
   [
    1675,
    257
   ],
   [
    1691,
    267
   ]
  ],
  "TATAELXSI": [
   [
    939,
    247
   ],
   [
    908,
    208
   ],
   [
    892,
    187
   ],
   [
    918,
    193
   ],
   [
    953,
    222
   ],
   [
    994,
    245
   ],
   [
    1021,
    216
   ],
   [
    1056,
    231
   ]
  ],
  "TATATECH": [
   [
    1317,
    234
   ],
   [
    1286,
    233
   ],
   [
    1244,
    200
   ],
   [
    1323,
    208
   ],
   [
    1366,
    193
   ],
   [
    1572,
    252
   ],
   [
    1665,
    267
   ],
   [
    1699,
    273
   ]
  ]
 }
};
function withIT(b){
 if(b.id!=='2027Q4'||b.rows.some(r=>r[0]===3))return b;
 const rows=[],reviews={},proof={},codes={},sources=b.sources.slice();
 for(const [title,short,stage,desc,why,watch,porter,companies] of itResearch.data){
  if(typeof title!=='string'||!Array.isArray(companies))throw Error('Invalid IT theme');
  const key=title.startsWith('AI-enabled')?'fs':title.startsWith('Alternative')?'cam':companies[0][5];
  reviews[title]=[Number(stage)-1,short,why,watch,itResearch.urls[key]];
  const members=companies.map(([t,name,model,business,role,k])=>{
   const url=itResearch.urls[k];
   codes[t]=t;
   proof[t]=[model==='Private'?'Private participant':model==='Adjacent exposure'?'Adjacent':'Confirmed',role,url];
   return [t,name,model,business,role,String(sources.push(url)-1)];
  });
  rows.push([3,title,desc,watch,members,porter]);
 }
 const it=analyse({rows,reviews,codes,history:itResearch.history});
 const itCompanies=it.all.map(x=>({...x,i:b.rows.length+x.i,privateCompany:!it.history[x.ticker]}));
 return {...b,rows:b.rows.concat(rows),sources,itCompanies,
  reviews:{...b.reviews,...reviews},history:{...b.history,...it.history},
  earnings:{...b.earnings,...it.earnings},codes:{...b.codes,...codes},proof:{...b.proof,...proof}};
}
function page(settings,history,weeks) {
  const name = escapeText(settings.name);
  const tagline = escapeText(settings.tagline);
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${name} — ${tagline}</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#f5f8fe;color:#112b52;font:16px/1.5 system-ui,sans-serif}
header{background:white;border-bottom:1px solid #dce6f4;position:sticky;top:0}
nav,form{max-width:1120px;margin:auto;padding:16px 24px}
nav{display:flex;align-items:center;gap:12px}
.brand{font:700 26px Georgia,serif;letter-spacing:-.8px;color:#102f60;text-decoration:none}
.philosophy{display:block;margin-top:3px;font:italic 400 clamp(13px,1.3vw,16px)/1.3 Georgia,"Times New Roman",serif;letter-spacing:.01em;color:#315887;text-wrap:balance}
.tagline{font:400 13px Georgia,serif;letter-spacing:0;color:#4b6381}
nav button{margin-left:auto;cursor:pointer;padding:7px;border-radius:50%;width:40px;height:40px;flex:none;display:grid;place-items:center;background:none;border:1px solid #ccd9ed;color:#3a5a8a}
nav button:hover,button[aria-expanded=true]{background:#e5eeff;border-color:#3763ba;color:#1250a6}
form{padding-top:0}
input{width:100%;background:#f5f8fe;border-radius:10px;border:1px solid #ccd9ed;padding:12px 14px;font:inherit;color:inherit}
:focus-visible{outline:2px solid #1250a6;outline-offset:2px}
output{display:block;color:#4b6381;font-size:14px}
output:not(:empty){margin-top:10px}
@media(max-width:600px){nav,form{padding-inline:16px}nav{gap:9px}.brand{font-size:22px}.tagline{display:block;font-size:12px}}
main{max-width:1120px;margin:auto;padding:32px 24px}header{z-index:2}h1,h2,h3,p{margin:0}h1{font-size:clamp(24px,3vw,33px);letter-spacing:-1px;line-height:1.2}h2{font-size:19px;line-height:1.26;letter-spacing:-.4px}p,small{color:#526982;font-size:14px}small{font-size:12px}button,select{font:600 14px system-ui;cursor:pointer;color:#16457b;background:white;border:1px solid #d7e3f0;padding:10px 15px;border-radius:10px}.top,.row,.tabs{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}.top{margin:0 0 19px}.tabs{justify-content:flex-start;margin:18px 0 22px;gap:6px}.tabs button.active{background:#10396c;color:white;border-color:#10396c}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(307px,100%),1fr));gap:15px}.card{display:flex;flex-direction:column;align-items:stretch;gap:13px;text-align:left;padding:20px;background:white;border:1px solid #dbe5f0;border-radius:16px;box-shadow:0 3px 10px #193e7005;color:#112b52;min-width:0}button.card:hover{border-color:#3e77c3;box-shadow:0 5px 15px #16487c12}button.card{font-weight:400;line-height:1.5}.pill{background:#e9f2ff;color:#144b91;padding:4px 9px;border-radius:6px;font:bold 11px system-ui;letter-spacing:.4px}.primary{background:linear-gradient(135deg,#102e59,#1556a0);color:white;border:0}.primary p,.primary small,.primary .foot{color:#e2eeff}.primary .pill{background:#ffffff21;color:white}.foot{margin-top:auto;display:flex;justify-content:space-between;align-items:center;border-top:1px solid #a4bbd644;padding-top:12px;color:#215795;font-size:13px}.key{font-size:11px;letter-spacing:1.1px;font-weight:750;color:#3868a1;text-transform:uppercase}.lead{padding:18px 20px;border-left:4px solid #246aca;background:#e7f1ff;border-radius:0 12px 12px 0;margin:17px 0 21px}.lead p{color:#163e71;margin-top:4px}.card b{font-size:12px;display:block;margin-bottom:3px;color:#1d497a}.card a{color:#225faa}footer{margin:23px 0;color:#53677d;font-size:13px}.back{margin-bottom:18px}select{max-width:100%}@media(max-width:600px){main{padding:20px 14px}.tabs button{padding:8px 11px}.card{padding:17px}} 
.tabs{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:9px}.tabs button{padding:13px 4px;white-space:nowrap}.tabs button:hover:not(.active){border-color:#3763ba;background:#edf4ff}@media(max-width:780px){.tabs{display:flex}.tabs button{flex:auto;padding:10px 12px}}header nav{flex-wrap:nowrap} .card{overflow-wrap:anywhere}
.jcBox,#evidence{background:white;border:1px solid #dbe5f0;border-radius:16px;padding:18px;margin:15px 0}.jcBox h2,#evidence h2{margin:5px 0}.jcScroll{overflow-x:auto;margin:12px 0}.jcBody{min-width:790px}.jcBody svg{display:block;width:100%}.jcColumns{display:grid;grid-template-columns:repeat(5,1fr)}.jcColumns>div{padding:8px 5px}.jcColumns>div:nth-child(3){background:#e4f7f0;border-radius:0 0 10px 10px}.jcColumns h3{text-align:center;font-size:14px;margin-bottom:8px}.jcItem{display:block;width:100%;font-size:13px;padding:8px 4px;margin:4px 0;background:#f6f9ff;border:1px solid #e2eaf5}.jcItem:hover,.jcItem[aria-pressed=true],#focusToggle[aria-pressed=true]{color:white;background:#007661}.jcShort{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:5px;margin:14px 0}.jcFacts{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin:15px 0}.jcFacts b{display:block;color:#10396c}#evidence{scroll-margin:100px;border-left:4px solid #007661}#evidence a{color:#195ba1;font-size:14px}.jcBox summary{cursor:pointer;font-weight:600}.jcBox p{margin-top:8px}.jcTools{display:flex;gap:8px;flex-wrap:wrap}#jcMode{background:#10396c;color:white}.tabs[hidden]{display:none}@media(max-width:650px){.jcFacts{grid-template-columns:1fr}.jcBox,#evidence{padding:12px}.jcTools{width:100%}.jcTools select{flex:1;min-width:0}}
.sections,.switch{display:flex;gap:6px;flex-wrap:wrap}.sections{margin-bottom:22px;border-bottom:1px solid #dce6f4;padding-bottom:10px}.sections a{font-size:14px;text-align:center;font-weight:600;text-decoration:none;color:#365781;padding:9px 14px;border-radius:9px}.sections a[aria-current=page],.switch button[aria-pressed=true]{background:#10396c;color:white}.sections a:hover{box-shadow:inset 0 0 0 1px #9bb9dc}.intro{margin:14px 0}.stocklist{border-radius:15px;overflow:hidden;background:white;border:1px solid #dbe5f0}.stock+.stock{border-top:1px solid #e5edf6}.stock summary{display:grid;grid-template-columns:30px 2.4fr 42px 1fr 1fr 1.3fr;align-items:center;gap:10px;cursor:pointer;padding:13px 18px;font-size:14px}.stock summary:hover,.stock[open] summary{background:#edf5ff}.stock small{display:block;font-weight:400}.num{color:#2267ab;font-size:16px}.stat{text-align:right;font-weight:600;font-variant-numeric:tabular-nums}.stat:last-child:before{content:'＋ ';color:#137761}.stock[open] .stat:last-child:before{content:'− '}.notes{padding:0 20px 20px}.notes p{margin-bottom:8px}.notes a,.jcBox a{font-size:13px;color:#18528e}.notes .row{margin-top:14px}@media(max-width:760px){.sections{display:grid;grid-template-columns:1fr 1fr}.sections a,.switch button{font-size:13px;padding:9px 6px}.stock summary{grid-template-columns:1fr 1fr 1.3fr;padding:12px;gap:6px;font-size:13px}.stock summary span:nth-child(2){grid-column:1/3;grid-row:1}.stock .pill{justify-self:end}.num{display:none}.stat{text-align:left}.stock small{font-size:11px}}
.switch a{font-size:14px;font-weight:600;text-decoration:none;border:1px solid #dae5f6;padding:9px 14px;border-radius:10px;background:white;color:#16457b}.switch a[aria-current=true]{background:#10396c;color:white}.legend{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin:15px 0}.legend div{padding:10px;background:white;border-radius:10px;border-top:3px solid #88a8d3;font-size:13px}.legend small{display:block}.legend div:nth-child(3),.j3{background:#dcf6ec;color:#00624a;border-color:#118262}.j5{background:#fdf1de;color:#92500c}.pickrow{display:grid;grid-template-columns:46px minmax(0,1fr);align-items:start}.pickrow+.pickrow{border-top:1px solid #e0e9f5}.star{border:0;font-size:24px;padding:13px 0}.star[aria-pressed=true]{color:#ae6700}.stock summary{grid-template-columns:24px 2fr .64fr 1.15fr 1fr .6fr;padding:14px 10px}.stock summary span:nth-child(2){grid-column:auto;grid-row:auto}.stock summary span{min-width:0}.stock summary small{margin-top:3px}.notes{min-width:0;overflow-wrap:anywhere}.notes table{border-collapse:collapse;width:100%;font-size:13px;white-space:nowrap}.notes td,.notes th{text-align:right;padding:8px;border-bottom:1px solid #deebf6}.notes td:first-child,.notes th:first-child{text-align:left}.notes .jcScroll{max-width:100%}#notice{margin:12px;color:#8a4a00}.stock summary::-webkit-details-marker{display:none}@media(max-width:780px){.legend{grid-template-columns:repeat(2,1fr)}.legend div:nth-child(3){grid-column:1/-1}.pickrow{grid-template-columns:33px minmax(0,1fr)}.stock summary{grid-template-columns:.7fr 1.25fr 1fr;gap:11px 4px}.stock summary span:nth-child(2){grid-column:1/3;grid-row:1}.stock summary span:last-child{grid-row:1;grid-column:3;text-align:right}.num{display:none}.notes{padding:0 8px 15px}.stock summary .pill{padding:3px 5px}.switch a{font-size:12px;padding:8px}.jcBody{min-width:730px}.jcColumns h3{font-size:12px}}.jcItem.companyLabel{display:flex;flex-direction:column;align-items:center;gap:4px;line-height:1.3;padding:9px 4px;overflow-wrap:anywhere}.companyLabel small{font-size:11px;letter-spacing:.55px;color:inherit;opacity:.85}.companyLabel strong{font-size:13px}#evidence h2 .pill{display:inline-block;vertical-align:middle}
.wv,.wmetrics{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:12px 0}.wv button,.wv select,.wscroll input,#wtime{font:inherit;border:1px solid #cadbec;border-radius:9px;padding:8px;background:white;color:#163b68}.wv button[aria-pressed=true],.wv button:last-child:nth-child(3){background:#143f70;color:white}.wlist article{border:1px solid #dae6ef;border-radius:14px;background:white;margin:10px 0;padding:16px}.wlist small{display:block;color:#516784;margin:6px 0}.wlist summary,.wv button,.wstar,.lead summary{cursor:pointer}.wstar{float:right;border:0;background:none;font-size:23px;color:#a06700}.wmetrics{font-size:14px;gap:8px 20px;font-variant-numeric:tabular-nums;margin-bottom:0}.wmetrics strong{background:#e7efff;color:#214c88;border-radius:8px;padding:5px 9px}.wlist p,.lead details p{font-size:14px;line-height:1.6}.wscroll{overflow:auto;margin:16px 0}.wscroll td,.wscroll th{padding:6px;text-align:left}.wscroll input{width:98px}.sd{display:grid;gap:16px;font-variant-numeric:tabular-nums}.sd section,.sh{background:white;border:1px solid #dae4f1;padding:18px;border-radius:16px;min-width:0}.sd .sh{background:#102e55;color:white;padding:24px}.sd .sh p,.sh .key,.sh small{color:#c0d6ef}.sh h2{font-size:clamp(23px,4vw,33px);color:white;margin:10px 0}.sd p{font-size:14px;line-height:1.55;margin:8px 0}.sd progress{width:100%;height:9px;accent-color:#169887}.sm{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin-top:12px}.sd small{display:block;font-size:12px;margin:4px 0}.sm b{font-size:19px}.se,.sb{display:flex;flex-wrap:wrap;align-items:end;gap:12px;margin:12px 0}.sb{align-items:center;font-size:14px}.sb b{min-width:165px}.sb progress{flex:1;min-width:55px}.se label{font-size:12px;flex:1;min-width:118px}.sd select,.sd input{display:block;max-width:100%;margin-top:5px;padding:9px;border:1px solid #cfddeb;border-radius:8px;background:#f8fbff;color:#183758;font:inherit;font-size:14px}.sd input[type=checkbox]{width:auto;display:inline;margin-right:6px}.sd button{border:0;background:#174879;color:white;border-radius:8px;cursor:pointer;padding:11px}.sd [data-op=exit]{background:#9a3f39}.sd strong{color:#95411f}.sd details{border-top:1px solid #e4ebf4;margin-top:12px}.sd summary{display:grid;grid-template-columns:2fr .85fr 1fr 1fr 1fr 1fr;align-items:center;gap:8px;font-size:14px;cursor:pointer;padding:12px 0 4px}.sd summary b:only-child{grid-column:1/-1}.sd em{background:#edf4fc;border-radius:8px;color:#254979;padding:8px;font-style:normal;text-align:center}.sd summary span small{color:#5c7089}@media(max-width:820px){.sd summary,.sm{grid-template-columns:1fr 1fr}.sd section,.sd .sh{padding:12px}.sd summary span{overflow-wrap:anywhere}}.sd select{width:auto}.sd .se input[type=number]{width:100%}.sd .se label{min-width:120px}.sd summary{list-style:none}.sd details>summary:only-child{display:block}.sd .se select{width:100%}</style></head>
<body>
<header><nav aria-label="Main">
<svg aria-hidden="true" width="36" height="36" viewBox="0 0 36 36"><rect fill="#0d3677" width="36" height="36" rx="10"/><path d="M18 7Q22.5 11 18 15Q13.5 11 18 7Z" fill="white"/><path d="M18 29Q13.5 25 18 21Q22.5 25 18 29Z" fill="white"/><path d="M7 18Q11 13.5 15 18Q11 22.5 7 18Z" fill="white"/><path d="M29 18Q25 22.5 21 18Q25 13.5 29 18Z" fill="white"/><circle cx="18" cy="18" r="3.2" fill="white"/></svg>
<a class="brand" href="#">${name}<span class="tagline"> — ${tagline}</span><span class="philosophy">Today’s satellite, tomorrow’s core.</span></a>
<button type="button" aria-label="Search" aria-expanded="false" aria-controls="search"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg></button>
</nav>
<form id="search" role="search" hidden>
<input type="search" autocomplete="off" aria-label="Search Dhanvarsha" placeholder="Search all themes and companies…">
<output aria-live="polite"></output>
</form></header>
<main><div class="top"><div><div class="key">Sunrise sectors · Quarterly review</div><h1>Sector research</h1></div><div class="jcTools"><select aria-label="Financial quarter"><option>Q1 · Apr–Jun 2026</option><option>Q2 · Jul–Sep 2026</option><option>Q3 · Oct–Dec 2026</option><option selected>Q4 · Jan–Mar 2027</option></select></div></div><div class="sections" role="navigation" aria-label="Research pages"><a href="#">Sector cards</a><a href="#jcurve">J-curve</a><a href="#ipo">IPO Watchlist</a><a href="#sunrise">Sunrise Top 10</a><a href="#satellite">Satellite Portfolio</a></div><div class="tabs"></div><section id="panel"></section><footer>Research priorities · Company inclusion does not establish production volumes, valuation or price strength.</footer></main>
<script>
const $=s=>document.querySelector(s),panel=$('#panel'),tabs=$('.tabs'),q=$('select'),form=$('form'),input=$('input'),toggle=$('nav button');
const historyRows=${JSON.stringify(history).replaceAll('<','\\u003c')};
const pvmWeeks=${JSON.stringify(weeks).replaceAll('<','\\u003c')};
const book=[null,null,null,...historyRows];
q.length=3;
historyRows.forEach(r=>q.add(new Option(r.label,r.id)));
q.selectedIndex=book.length-1;

const link=(url,label)=>'<a target="_blank" rel="noopener noreferrer" href="'+url+'">'+label+' ↗</a>';
const matches=s=>s.toLowerCase().includes(input.value.trim().toLowerCase());
function drawIPO(){
 const list=(pipeline[q.selectedIndex]||[]).slice(0,10);
 const cards=list.filter(r=>matches(r.slice(0,5).join(' '))).map(([name,sector,status,fact,next,label,url])=>
 '<article class="card"><div class="row"><span class="pill">'+status+'</span><small>'+sector+'</small></div><h2>'+name+'</h2><p>'+fact+'</p><p><b>Next milestone</b>'+next+'</p><div class="foot">'+link(url,label)+'</div></article>').join('');
 panel.innerHTML='<div class="lead"><div class="key">Future opportunities · '+list.length+' / 10</div><p>'+(list.length?'' + (only?'2 Jan 2027':current().review) + ' review · Private watch means no public issue has been confirmed.':'No IPO research saved for this quarter.')+'</p></div><div class="grid">'+(cards|| (list.length?'<p>No matches in this watchlist.</p>':''))+'</div>';
}

const signed=n=>(n>0?'+':'')+n.toFixed(1);
let curve=location.hash==='#jcurve'||location.hash==='#company',pick=-1,focusOnly=false;
const paths=['','jcurve','company','ipo','sunrise','satellite'];
let dvPage=paths.includes(location.hash.slice(1))?location.hash.slice(1):'';
function route(target){
 dvPage=target;curve=target==='jcurve'||target==='company';detail=pick=-1;focusOnly=false;input.value='';
 draw();window.scrollTo(0,0);
}
window.onhashchange=()=>route(paths.includes(location.hash.slice(1))?location.hash.slice(1):'');
function openTheme(i){group=quarters[q.selectedIndex][i][0];input.value='';view(i)}
const groups=['Industrials','Financials','Healthcare','IT','Consumption'];
const quarters=book.map(x=>x?.rows||[]),reviews=book.map(x=>x?.reviews||{}),pipeline=book.map(x=>x?.ipos||[]);
const current=()=>book[q.selectedIndex];
let sources=[],starOnly=false,companyPick='',storageMessage='';
const labels=[['Formation','Approaching','Inflection','Scaling','Maturity'],['Investment','Conversion','Inflection','Sustained','Cooling']];
const notes=[['Capacity takes shape','Orders start','Adoption accelerates','Demand expands','Growth normalises'],['Loss or break-even','First gain or recovery','Profit growth accelerates','Repeated growth','Growth slows or stalls']];
const stages=labels[0];
const modeNav=co=>(current()?.itCompanies?'<div class="row"><button aria-pressed="'+(!itOnly)+'" onclick="scopeIT(false)">All categories</button><button aria-pressed="'+itOnly+'" onclick="scopeIT(true)">IT · 5 themes</button></div>':'')+'<div class="switch"><a href="#jcurve" aria-current="'+(!co)+'">Sector J-curve</a><a href="#company" aria-current="'+co+'">Company J-curve</a></div>';
const legend=co=>'<div class="legend">'+labels[co].map((l,i)=>'<div><b>J'+(i+1)+' · '+l+'</b><small>'+notes[co][i]+'</small></div>').join('')+'</div>';
const badge=n=>n?'<span class="pill j'+n+'">J'+n+'</span>':'—';
const pct=n=>n==null?'—':signed(n)+'%';
const starKey=()=> 'dv.picks.'+current().id;
function stars(){
 try{return [...new Set(JSON.parse(localStorage.getItem(starKey())||'[]').filter(t=>current().top.includes(t)))].slice(0,6)}
 catch{return []}
}
function starAt(i){
 const t=current().top[i],chosen=stars(),on=chosen.includes(t);
 if(!on&&chosen.length>=6){$('#notice').textContent='Six selected. Remove a star before adding another.';return}
 try{localStorage.setItem(starKey(),JSON.stringify(on?chosen.filter(x=>x!==t):chosen.concat(t)));storageMessage=''}
 catch{storageMessage='Browser storage unavailable. Selection was not saved.'}
 const opened=[...document.querySelectorAll('.stock[open]')].map(d=>d.id);
 draw();opened.forEach(id=>{const el=document.getElementById(id);if(el)el.open=true});
}
function transition(x){
 const b=current(),r=b.earnings[x.ticker],prev=book[q.selectedIndex-1],prior=prev?.earnings[x.ticker];
 const before=prior?.marks[3][0]||r?.marks[2][0],now=r?.marks[3][0];
 return (before?badge(before)+' → ':'')+badge(now);
}
function detailHTML(x){
 const b=current(),t=x.ticker,r=b.earnings[t],p=b.proof[t],m=x.m;
 const url='https://www.screener.in/company/'+encodeURIComponent(b.codes[t]||t)+'/'+(['MACPOWER','INVPRECQ','INDNIPPON','TATAELXSI','E2E'].includes(t)?'':'consolidated/')+'#quarters';
 const body=r?r.changes.map((c,j)=>{
  const old=b.history[t][j],now=b.history[t][j+4];
  const pair=k=>(old?.[k]??'—')+' → '+(now?.[k]??'—');
  return '<tr><td>'+b.months[j]+' → '+b.months[j+4]+'</td><td>'+pair(0)+'</td><td>'+pair(1)+'</td><td>'+pct(c?.sales)+'</td><td>'+(c&&c.op===null?'Loss base':pct(c?.op))+'</td><td>'+(c?signed(c.margin)+' pp':'—')+'</td><td>'+badge(r.marks[j][0])+'</td></tr>';
 }).join(''):'';
 return '<div class="notes"><div class="jcFacts"><p><b>'+x.theme+' · Sector J'+x.stage+'</b>'+x.scope+'</p><p><b>Participation · '+(p?.[0]||'Awaiting review')+'</b>'+(p?.[1]||'No company disclosure attached for this theme.')+' '+(p?link(p[2],'Evidence'):'')+'</p></div>'+
 (r?'<div class="row"><h2>'+transition(x)+' &nbsp; '+r.marks[3][1]+'</h2><small>'+b.history[t].filter(Boolean).length+' / 8 quarters · ₹ crore</small></div><div class="jcScroll"><table><thead><tr><th>Same quarter</th><th>Sales</th><th>Operating profit</th><th>Sales YoY</th><th>Profit YoY</th><th>Margin Δ</th><th>Stage</th></tr></thead><tbody>'+body+'</tbody></table></div>':'')+
 (m?'<p>'+m.pass+' / 4 earnings checks · '+m.checks.map((ok,j)=>(ok?'✓ ':'× ')+['Sales','Operating profit','Margin','Two-quarter profit'][j]).join(' · ')+'</p>':'')+
 '<p>Company results may include other segments. Participation confirms exposure only. '+(r?.marks[3][0]===5?'Review weakening performance before considering an entry.':'')+'</p>'+
 '<div class="row"><button onclick="openTheme('+x.i+')">Explore sector →</button>'+(x.privateCompany?'Private · No comparable quarterly series':link(url,'Quarterly results'))+(t==='MTARTECH'?link('https://mtar.in/wp-content/uploads/2026/10/MTAR-Presentation-Q2FY27.pdf#page=12','Issuer EBITDA'):'')+'</div></div>';
}
const rules='<details class="jcBox"><summary>How eight quarters separate a jump from acceleration</summary><p>Compare four quarters with the same periods a year earlier. The arrows show the previous and latest report stages. Earlier marks are reconstructed from the available window. Profit growth is omitted when the base is zero or negative.</p><p>J1 is a proxy for investment and means non-positive operating profit. J2 flags a recovery or first gain. J3 requires a full window, three consecutive year-on-year gains in both sales and positive operating profit, two successive increases in the profit growth rate and expanding margins in both recent comparisons, latest by at least 0.5 percentage points. The previous stage uses the comparisons available at the time. J4 is repeated growth without that acceleration. J5 flags two slowdowns or stalled sales or profit. These are earnings signals, not proof of investment or maturity.</p><p>Confirmed means a direct product or service. Emerging means an order or qualification. Watch means current exposure is uncertain. Neither the earnings stage nor the evidence label changes the six-point ranking.</p></details>';
function pvmSignal(d,price,rv){
 const [fast,slow,g,l]=d.base,chg=price-d.c.at(-2);
 const avg=(v,n)=>v+2*(price-v)/(n+1);
 const e10=avg(fast,10),e21=avg(slow,21);
 const ratio=(a,b)=>a+b?100*a/(a+b):50;
 const r0=ratio(g,l),rsi=ratio(13*g+Math.max(0,chg),13*l+Math.max(0,-chg));
 const p=price>=.95*d.h&&price>e10&&e10>e21&&e10>fast&&e21>slow;
 return {e10,e21,r0,rsi,rv,ret:100*(price/d.c[0]-1),flags:[p,rv>=1.5,rsi>60&&rsi>r0]};
}
let wkTab=0,wkIndex=0;
function weeklyView(i){wkTab=i;input.value='';draw()}
const wkFmt=(v,s='')=>Number.isFinite(v)?v.toFixed(2)+s:'—';
const activeWeek=()=>pvmWeeks.filter(w=>w.quarter===current()?.id)[wkIndex]||pvmWeeks.find(w=>w.quarter===current()?.id);
function weeklyStars(){
 try{return JSON.parse(localStorage.getItem('dv.week.stars')||'[]')}catch{return []}
}
function weeklyStar(t){
 const a=new Set(weeklyStars());
 if(a.has(t))a.delete(t);else if(a.size<6)a.add(t);else return alert('Six saved. Remove one star first.');
 localStorage.setItem('dv.week.stars',JSON.stringify([...a]));draw()
}
// Satellite simulator. Immutable weekly inputs stay in D1. Private paper fills stay on this device.
const satKey='dv.paper.v1',satWeek=pvmWeeks.find(w=>w.date==='2026-12-31');
const satRows=satWeek?.rows||[],satFind=t=>satRows.find(x=>x.t===t);
const satParent=t=>t==='MTARTECH'?'Defence':satMap(satFind(t).theme);
function satMap(s){
 for(const [key,title] of [['Defence','Defence'],['Bearings','Precision engineering'],['Castings','Precision engineering'],['Drive','Electric mobility'],['Gas','Gas infrastructure'],['PCB','Electronics'],['Semiconductor','Semiconductors'],['Cooling','Data centres'],['Storage','Energy storage']])if(s.includes(key))return title;
 return 'Other'
}
const satSum=(a,f)=>a.reduce((n,x)=>n+f(x),0),satUp=n=>Math.ceil(n*100-1e-7)/100;
const satCash=n=>'₹'+n.toLocaleString('en-IN',{maximumFractionDigits:2});
const satDate=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata'}).format(new Date());
const satGap=(d,b)=>(Date.parse(d)-Date.parse(b))/86400000;
function satFill(s,t,p,d,old,technical=0,fees=0,method=''){
 const qty=Math.floor(s.cap/100/p),n=(old?.n||0)+1,q=(old?.q||0)+qty,cost=(old?.cost||0)+qty*p;
 const floor=satUp((cost+fees-(n<=2?Math.min(4500,s.cap*.0009,cost*.09):0))/q);
 const sl=Math.max(old?.sl||0,floor,satUp(technical));
 return {t,n,q,cost,sl,fees,mark:p,last:p,date:d,anchor:Math.max(p,old?.anchor||0),stale:old?.stale||0,review:old?.review||d,method:old?.method||method,qty,floor}
}
function satSeed(cap){
 const s={cap,hold:[],log:[],market:null};
 for(const t of ['SANSERA','HARSHA','SEDEMAC']){
  const p=satFind(t).close,x=satFill(s,t,p,'2027-01-01');
  if(x.qty){s.hold.push(x);s.log.push('Demo T1 · '+t+' · '+x.q+' × '+satCash(p))}
 }
 return s
}
function satRead(){try{return JSON.parse(localStorage.getItem(satKey))||satSeed(5000000)}catch{return satSeed(5000000)}}
let sat=satWeek?satRead():null;
function satSave(s){
 try{
  if(satRaw!==localStorage.getItem(satKey))return alert('Another tab changed the portfolio. Reload before saving.');
  localStorage.setItem(satKey,JSON.stringify(s));satRaw=localStorage.getItem(satKey);
 }catch{return alert('Local storage unavailable. Changes were not saved.')}
 sat=s;draw()
}
let satRaw;try{satRaw=localStorage.getItem(satKey)}catch{}
const satCost=x=>x.cost,satRisk=x=>Math.max(0,x.cost+x.fees-x.q*x.sl);
const satAlloc=(s,parent)=>satSum(s.hold.filter(x=>!parent||satParent(x.t)===parent),satCost);
function satMarket(m){
 if(!m||m.date!==satDate())return 'Awaiting current data';
 if(!(m.close>m.ema&&m.ema>m.prev))return 'Down or mixed trend';
 return m.breadth>50?'Uptrend':'Weak breadth'
}
function satBlock(s,x,d,technical,pvm){
 const o=s.hold.find(h=>h.t===x.t),delta=x.cost-(o?.cost||0);
 if(satMarket(s.market)!=='Uptrend'||d!==s.market.date)return 'Market gate closed';
 if(new Date(d).getUTCDay()!==5)return 'Friday entries only';
 if(!pvm)return 'Confirm the refreshed PVM checks';
 if(!o&&s.hold.length>=10)return 'Ten positions already open';
 if(x.n>5)return 'Fully grown';
 if(o&&(satGap(d,o.date)<7||x.last<=o.last))return 'Wait a week and require a higher price';
 if(o&&o.review!==d)return 'Record this Friday’s holding review first';
 if(o&&o.stale>=5)return 'Resolve stagnation before adding';
 if(!o&&satSum(s.hold,z=>z.n)>=30)return 'Tranche limit';
 if(satSum(s.hold,z=>z.n)>=30||satSum(s.hold.filter(z=>satParent(z.t)===satParent(x.t)),z=>z.n)>=15)return 'Tranche limit';
 if(!x.qty||x.cost>s.cap*.05+.001)return 'Company limit or insufficient tranche';
 if(satAlloc(s)+delta>s.cap*.3+.001)return 'Satellite limit';
 if(satAlloc(s,satParent(x.t))+delta>s.cap*.15+.001)return 'Parent theme limit';
 if(!(technical>=x.floor&&technical<x.last&&x.sl<x.last))return 'Support must allow a stop from '+satCash(x.floor)+' to below entry';
 if(x.n>=4&&!x.method)return 'Select a trailing method';
 if(s.log.some(l=>l.startsWith(d+' · EXIT · '+x.t+' ·')))return 'No same-day re-entry';
 return ''
}
function satReview(x,d,p,trail,breakout,low){
 const y={...x,mark:p};
 if(low<=x.sl||p<=x.sl)return {exit:'Protective stop'};
 if(new Date(d).getUTCDay()===5&&d>x.review){
  y.stale=breakout&&p>x.anchor?0:x.stale+1;
  if(y.stale===0)y.anchor=p;
  y.review=d;
  if(y.stale>=6)return {exit:'Six stagnant reviews'};
  if(y.n>=4&&trail>0)y.sl=Math.max(x.sl,satUp(trail));
  if(p<=y.sl)return {exit:'Trailing stop'}
 }
 return y
}
const satNum=k=>Number($('#sd'+k).value),satVal=k=>$('#sd'+k).value;
function satInput(k,label,v='',kind='number'){
 return '<label>'+label+'<input id="sd'+k+'" type="'+kind+'" step="any" min="0" value="'+v+'"></label>'
}
function satSetMarket(){
 const m={date:satVal('day'),close:satNum('close'),ema:satNum('ema'),prev:satNum('prev'),breadth:satNum('breadth')};
 if(m.date!==satDate()||![m.close,m.ema,m.prev].every(v=>v>0&&Number.isFinite(v))||!satVal('breadth')||m.breadth<0||m.breadth>100)return alert('Enter today’s complete index and breadth readings.');
 satSave({...sat,market:m,log:[...sat.log,m.date+' · '+satMarket(m)+' · breadth '+m.breadth+'%']})
}
function satSector(){
 const theme=satVal('parent'),r=satNum('sector'),b=satNum('bench');
 if(!satVal('sector')||!satVal('bench')||!Number.isFinite(r-b)||Math.min(r,b)<-100)return alert('Supply both 4-week returns.');
 satSave({...sat,indices:{...sat.indices,[theme]:{r,b,date:satDate()}}})
}
function satReset(){
 const c=satNum('cap');
 if(!Number.isSafeInteger(c)||c<600000||c>1000000000)return alert('Enter whole rupees from 6 lakh to 100 crore.');
 if(confirm('Start a fresh three-stock demo at '+satCash(c)+'? This replaces the local paper history.'))satSave(satSeed(c))
}
function satAct(i,op){
 const d=satDate(),s=structuredClone(sat),x=s.hold[i],t=x?.t||satVal('ticker'),p=satNum('p'+i);
 const msg=$('#sdmsg'+i),fail=m=>{msg.textContent=m};
 if(!(p>0&&Number.isFinite(p)))return fail('Enter a valid paper price.');
 function exit(reason){
  if(!confirm(reason+' · Record a full paper exit of '+x.q+' '+t+' at '+satCash(p)+'?'))return;
  s.hold.splice(i,1);s.log.push(d+' · EXIT · '+t+' · '+reason+' · '+x.q+' × '+satCash(p)+' · Gross P&L '+satCash(x.q*p-x.cost));satSave(s)
 }
 if(op==='exit')return exit('Manual exit');
 if(op==='review'){
  const l=satNum('low'+i),v=satNum('trail'+i);
  if(!(l>0&&l<=p))return fail('Enter the lowest price since the last review, up to the current price.');
  const y=satReview(x,d,p,v,$('#sdbr'+i).checked,l);
  if(y.exit)return exit(y.exit);
  if(y.review!==x.review&&x.n>=4&&!(v>0))return fail('Enter the selected trailing level.');
  if(y.stale===5&&x.stale!==5&&confirm('Week five. Exit the entire holding now? Cancel records a hold through week six.'))return exit('Week five');
  s.hold[i]=y;s.log.push(d+' · Review · '+t+' · '+satCash(p)+' · SL '+satCash(y.sl)+' · stagnant '+y.stale);return satSave(s)
 }
 const tech=satNum('tech'+i),fees=satNum('fee'+i);
 if(!t||!Number.isFinite(fees)||fees<(x?.fees||0))return fail('Check symbol and costs.');
 const y=satFill(s,t,p,d,x,tech,fees,satVal('method'+i));
 const block=satBlock(s,y,d,tech,$('#sdpvm'+i).checked);
 if(block)return fail(block);
 if(!confirm(t+' · T'+y.n+' · '+y.qty+' × '+satCash(p)+' · common stop '+satCash(y.sl)+' · residual risk '+satCash(satRisk(y))+' · Save paper fill?'))return;
 if(x)s.hold[i]=y;else s.hold.push(y);
 s.log.push(d+' · T'+y.n+' · '+t+' · '+y.qty+' × '+satCash(p)+' · SL '+satCash(y.sl)+' · '+satParent(t));satSave(s)
}
function satEditor(i,x){
 const field=(id,label,v)=>satInput(id+i,label,v),check=(id,label)=>'<label class="tick"><input type="checkbox" id="sd'+id+i+'">'+label+'</label>',btn=(op,label)=>'<button data-op="'+op+'" onclick="satAct('+i+',this.dataset.op)">'+label+'</button>';
 const method=x?.method||'<label>Trail from T4<select id="sdmethod'+i+'"><option value="">Choose</option><option>Weekly EMA9</option><option>Weekly EMA11</option><option>ATR trail</option></select></label>';
 return '<div class="se">'+field('p','Paper price ₹')+(x?field('low','Low since review ₹')+(x.n>=4?field('trail',x.method+' level ₹'):'')+check('br','Confirmed breakout above last progress price')+btn('review','Review holding')+btn('exit','Exit 100%'):'')+'</div>'+(x?.n===5?'<p>Core review due · Keep trailing until transferred or exited.</p>':'<div class="se">'+field('tech',x?.n>=3?'Proposed trailing SL ₹':'Technical SL ₹')+field('fee','Total round-trip costs ₹',x?.fees||0)+(x?.method?'<input type="hidden" id="sdmethod'+i+'" value="'+method+'">':method)+check('pvm','Friday PVM confirmed at this price')+btn('buy',x?'Preview add':'Preview T1')+'</div>')+'<strong role="status" id="sdmsg'+i+'"></strong>'
}
function drawSatellite(){
 if(!sat){panel.textContent='Demo snapshot unavailable';return}
 const s=sat,h=s.hold,c=s.cap,a=satAlloc(s),f=satCash,m=s.market||{},gate=satMarket(m),open=gate==='Uptrend',used=satSum(h,x=>x.n);
 const metric=(k,v,w)=>'<div><small>'+k+'</small><b>'+v+'</b><small>'+w+'</small></div>';
 const themes=[...new Set(h.map(x=>satParent(x.t)))].sort();
 const rows=h.map((x,i)=>{
 const action=x.stale===5?'Exit decision':x.stale===4?'Review':x.n===5?'Core review due':x.n>=4?'Ride':'Hold';
 return '<details><summary><span><b>'+satFind(x.t).name+'</b><small>'+satParent(x.t)+' · '+x.t+'</small></span><span>T'+x.n+' / 5<small>'+x.q+' shares</small></span><span>'+f(x.cost)+'<small>Avg '+f(x.cost/x.q)+'</small></span><span>'+f(x.sl)+'<small>Common SL</small></span><span>'+f(satRisk(x))+'<small>Planned risk</small></span><em>'+action+' ▾</em></summary><p>Last mark '+f(x.mark)+' · Last weekly review '+x.review+' · '+x.stale+' stagnant weeks · Progress reference '+f(x.anchor)+' · Profit protected '+f(Math.max(0,(x.sl*x.q)-x.cost-x.fees))+' · Giveback to stop '+f(Math.max(0,x.mark-x.sl)*x.q)+'</p>'+satEditor(i,x)+'</details>'
 }).join('');
 const candidates=satRows.filter(r=>!h.some(x=>x.t===r.t)).sort((a,b)=>a.name.localeCompare(b.name));
 panel.innerHTML='<div class="sd"><div class="sh"><div class="key">PAPER PORTFOLIO · '+f(c)+' BASE · '+satDate()+' IST</div><h2>'+f(c*.3-a)+' available</h2><p>'+f(a)+' invested at cost of '+f(c*.3)+' satellite budget</p><progress max="30" value="'+(100*a/c)+'"></progress><div class="sm">'+metric('Positions',h.length+' / 10',h.filter(x=>x.n===5).length+' of 6 fully grown')+metric('Tranches',used+' / 30',f(c*.01)+' per tranche')+metric('Planned capital risk',f(satSum(h,satRisk)),'Before gaps and slippage')+metric('Market gate',open?'Uptrend':'Paused',gate)+'</div></div>'+
 '<p>Demo seeded from 31 Dec 2026 closes for the 1 Jan Friday review. Simulated entries only. No live feed, broker orders or automatic stops. Changes stay in this browser.</p>'+
 '<section><h3>Market direction &amp; breadth</h3><p>'+(open?'Uptrend · Review existing winners first.':'New positions and adds paused. Reviews and exits remain available.')+' Manual readings · Nifty 500 above a rising 10-week EMA and breadth above 50% required.</p><div class="se">'+satInput('day','As of (IST)',m.date||satDate(),'date')+satInput('close','Nifty 500',m.close)+satInput('ema','10W EMA',m.ema)+satInput('prev','Prior 10W EMA',m.prev)+satInput('breadth','% above 50D SMA',m.breadth)+'<button onclick="satSetMarket()">Check market</button></div></section>'+
 '<section><h3>Parent themes · 15% ceiling each</h3>'+themes.map(t=>'<div class="sb"><b>'+t+'</b><progress max="15" value="'+(100*satAlloc(s,t)/c)+'"></progress><span>'+f(satAlloc(s,t))+' / '+f(.15*c)+'</span></div>').join('')+'<p>Related defence segments share one limit. MTAR is grouped with Defence for this demo. </p><details><summary><b>Theme index strength · manual</b></summary><p>Compare the same four weeks for a sector index (for example Nifty India Defence) and Nifty 500. Positive spreads highlight themes for individual stock review.</p><div class="se"><select id="sdparent" aria-label="Parent theme">'+[...new Set(satRows.map(r=>satParent(r.t)))].sort().map(t=>'<option>'+t+'</option>').join('')+'</select>'+satInput('sector','Index return %')+satInput('bench','Nifty 500 return %')+'<button onclick="satSector()">Compare</button></div>'+Object.entries(s.indices||{}).sort(([,x],[,y])=>y.r-y.b-x.r+x.b).map(([t,z])=>'<p>'+t+' · '+(z.r>z.b?'Leading':'Not leading')+' · '+(z.r-z.b).toFixed(2)+' pp · '+z.date+'</p>').join('')+'</details></section>'+
 '<section><h3>Holdings · review before adding</h3>'+rows+'<details><summary><b>＋ New paper position</b></summary><select id="sdticker" aria-label="New stock">'+candidates.map(r=>'<option value="'+r.t+'">'+r.name+' · '+satParent(r.t)+'</option>').join('')+'</select>'+satEditor(-1)+'</details></section>'+
 '<section><details><summary><b>Rules &amp; demo settings</b></summary><p>Friday only · One higher-priced tranche per stock per week. Check price, relative volume and momentum in Friday review before confirming. The demo uses whole shares and cash left over stays unused. Technical stops must fit the risk budget. T1 and T2 risk up to 9% of one tranche capped at ₹4,500 per company. T3 protects combined cost including entered charges. T4 and T5 use your supplied weekly EMA9, EMA11 or ATR stop, never below the prior stop or breakeven.</p><p>Record one completed review each Friday. A confirmed breakout above the last progress reference resets stagnation. Four stagnant reviews flag review, five prompt a decision, six trigger full exit. Missed observations are not inferred. A breached stop takes precedence. Use the simulated fill price for exits. Resetting replaces this browser’s demo.</p><div class="se">'+satInput('cap','Capital in rupees',c)+'<button onclick="satReset()">Reset demo</button></div></details><details><summary><b>Paper activity · '+s.log.length+'</b></summary>'+s.log.slice().reverse().map(l=>'<p>'+l+'</p>').join('')+'</details></section></div>'
}

function drawWeekly(rows){
 const w=activeWeek();if(!w)return drawSun(rows);
 const weeks=pvmWeeks.filter(v=>v.quarter===w.quarter);
 const head='<div class="wv">'+['Thursday · '+w.top.length,'Friday review','Universe · '+w.rows.length,'Quarterly Top 10'].map((s,i)=>'<button aria-pressed="'+(wkTab===i)+'" onclick="weeklyView('+i+')">'+s+'</button>').join('')+'</div>';
 if(wkTab===3){drawSun(rows);panel.insertAdjacentHTML('afterbegin',head);return}
 const a=w.rows.slice().sort((a,b)=>(a.rank||99)-(b.rank||99)||a.t.localeCompare(b.t));
 const stamp=weeks.length===1?w.date:'<select aria-label="Week" onchange="wkIndex=this.selectedIndex;draw()">'+weeks.map(v=>'<option '+(v===w?'selected':'')+'>'+v.date+'</option>').join('')+'</select>';
 const banner=head+'<div class="lead"><div class="key">'+stamp+' · Thursday close · '+w.version+'</div>';
 if(wkTab===1){
 const dt=new Date(Date.parse(w.date)+86400000).toISOString().slice(0,10);
 panel.innerHTML=banner+'<h2>Friday · '+dt+' · 14:45–15:30 IST</h2><p>Manual review only. Enter a single time-matched snapshot for all qualifiers. Use cumulative weekly volume divided by its average at the same time over ten prior weeks. Add optional wildcards with a daily high more than 5% above Thursday close.</p><label>Snapshot time (IST) <input type="time" id="wtime" min="14:45" max="15:30"></label><div class="wscroll"><table><thead><tr><th>Symbol</th><th>Thu ₹</th><th>13W high</th><th>Price</th><th>Day high</th><th>RVOL ×</th></tr></thead><tbody id="wbody"></tbody></table></div><div class="wv"><select aria-label="Wildcard" id="wwild"><option value="">Choose wildcard</option>'+a.filter(x=>!x.rank&&x.rv).map(x=>'<option>'+x.t+'</option>').join('')+'</select><button onclick="addWild()">Add</button><button onclick="reviewWeek()">Check snapshot</button></div><p id="wresult">Pending · No live feed. Inputs clear when you leave this view.</p></div>';
 $('#wbody').innerHTML=a.filter(x=>x.rank).map(wRow).join('');
 panel.oninput=()=>{if($('#wresult'))$('#wresult').textContent='Pending · Recheck snapshot'};return}
 panel.oninput=null;
 const f=wkFmt,stars=weeklyStars();
 const list=a.filter(x=>(wkTab===2||x.rank)&&matches(x.name+' '+x.t+' '+x.theme));
 panel.innerHTML=banner+'<h2>'+w.top.length+' of '+a.length+' passed all three checks</h2><p>J2 and J3 themes plus reviewed exceptions · '+a.filter(x=>x.rv!=null).length+' full readings · '+a.filter(x=>x.rv==null).length+' partial. Ranked by 13-week return. Open a name for evidence.</p><details><summary>How the screen works</summary><p>Price within 5% of or above the prior 13-week high and above rising weekly EMA10 &gt; rising EMA21. Volume ≥ 1.5× the ten-week average for the first four sessions. Weekly Wilder RSI(14) above 60 and rising vs last week. Thursday is provisional. A dash means unavailable.</p><p>E1 sales growth and E2 additional operating profit compare Apr–Sep 2026 with Apr–Sep 2025. E3 estimates incremental ROIC from the change in after-tax EBIT divided by additional invested capital (equity + debt − liquid investments), only for capital growth ≥ 5%. Evidence does not affect rank.</p></details></div><div class="wlist">'+(list.map(x=>{
 const partial=x.rv==null;
 return '<article><button class="wstar" aria-label="Star '+x.t+'" aria-pressed="'+stars.includes(x.t)+'" onclick="weeklyStar(this.dataset.t)" data-t="'+x.t+'">'+(stars.includes(x.t)?'★':'☆')+'</button><details><summary><b>'+(x.rank?'#'+x.rank+' · ':'')+x.name+'</b> · '+x.t+'<small>'+x.theme+' · J'+x.stage+'</small><span class="wmetrics"><strong>'+(partial?'Partial':x.close>x.high?'Above high':x.close>=.95*x.high?'Near high':'Below range')+'</strong><span>₹'+f(x.close)+'</span><span>Vol '+f(x.rv,'×')+'</span><span>RSI '+f(x.rsi)+'</span><span>13W '+f(x.ret,'%')+'</span></span></summary><p>'+['Price','Volume','Momentum'].map((s,i)=>s+' '+(x.flags?.[i]==null?'—':x.flags[i]?'✓':'✕')).join(' · ')+'</p><p>'+(partial?'Incomplete window. Available price evidence only.':'Prior high ₹'+f(x.high)+' · EMA10 ₹'+f(x.e10)+' · EMA21 ₹'+f(x.e21)+' · Previous RSI '+f(x.r0)+' · Largest session '+f(x.peak,'%')+' of volume')+'</p><p>E1 sales '+f(x.e1,'%')+' · E2 operating profit Δ '+f(x.e2,' Cr')+' · E3 incremental ROIC '+f(x.prior,'%')+' → '+f(x.e3,'%')+' (FY25 → FY26)</p></details></article>'
 }).join('')||'No matches')+'</div>'
}
function wRow(x){return '<tr data-id="'+x.t+'"><th>'+x.t+'</th><td>'+x.close+'</td><td>'+x.high+'</td>'+['price','high','RVOL'].map(k=>'<td><input type="number" step="any" aria-label="'+x.t+' '+k+'"></td>').join('')+'</tr>'}
function addWild(){
 const t=$('#wwild').value;if(!t)return;
 $('#wbody').insertAdjacentHTML('beforeend',wRow(activeWeek().rows.find(x=>x.t===t)));
 $('#wwild').selectedOptions[0].remove();$('#wwild').selectedIndex=0;$('#wresult').textContent='Pending'
}
function reviewWeek(){
 const w=activeWeek(),time=$('#wtime').value,res=$('#wresult'),out=[];
 if(!time||time<'14:45'||time>'15:30')return res.textContent='Use 14:45–15:30 IST';
 for(const tr of document.querySelectorAll('#wbody tr')){
  const x=w.rows.find(x=>x.t===tr.dataset.id);
  const [p,h,v]=Array.from(tr.querySelectorAll('input'),z=>z.valueAsNumber);
  if(!(p>0&&h>=p&&v>0))return res.textContent='Pending · Check '+x.t;
  const s=pvmSignal(w.inputs[x.t],p,v);
  if(p>x.close&&(x.rank||h>1.05*x.close)&&s.flags.every(Boolean))out.push({t:x.t,ret:s.ret,above:p>x.high});
 }
 res.textContent=time+' IST · Review only · '+(out.sort((a,b)=>b.ret-a.ret||a.t.localeCompare(b.t)).slice(0,2).map(x=>x.t+(x.above?' above high':' near high')).join(' · ')||'No confirmations')
}

function drawSun(rows){
 const b=current();if(!b){panel.innerHTML='<p class="lead">No results saved for this quarter.</p>';return}
 const all=b.all,eligible=all.filter(x=>x.timing),missing=eligible.filter(x=>!x.m),ranked=eligible.filter(x=>x.ok);
 const chosen=stars(),prev=book[q.selectedIndex-1];
 const shown=b.top.map((t,i)=>{
  const x=all.find(y=>y.ticker===t),on=chosen.includes(t);
  if(starOnly&&!on||!matches([x.name,x.theme,t,x.v[1]].join(' ')))return '';
  return '<div class="pickrow"><button class="star" aria-pressed="'+on+'" aria-label="Star '+x.name+'" onclick="starAt('+i+')">'+(on?'★':'☆')+'</button><details id="pick'+i+'" class="stock"><summary><span class="num">'+(i+1)+'</span><span><strong>'+x.name+'</strong>'+(prev&&!prev.top.includes(t)?' · New':'')+'<small>'+x.v[1]+'</small></span><span>'+badge(x.stage)+'<small>Sector</small></span><span>'+transition(x)+'<small>Company · QoQ</small></span><span>'+ (b.proof[t]?.[0]||'Review')+'<small>Participation</small></span><span>'+x.score+'/6 ▾<small>Score</small></span></summary>'+detailHTML(x)+'</details></div>';
 }).join('');
 panel.innerHTML='<div class="row"><div class="switch"><button aria-pressed="'+!starOnly+'" onclick="starOnly=false;draw()">Top 10</button><button aria-pressed="'+starOnly+'" onclick="starOnly=true;draw()">★ '+chosen.length+' / 6</button></div><small>Results through '+b.months[7]+' · Stars saved in this browser for this quarter</small></div><p id="notice" role="status">'+storageMessage+'</p><div class="stocklist">'+(shown||'<p class="lead">No matching companies. Select a star in Top 10 to save an idea.</p>')+'</div>'+legend(1)+rules+
 '<details class="jcBox"><summary>Selection rules · '+ranked.length+' qualify from '+eligible.length+' J2–J3 companies</summary><p>'+all.length+' distinct businesses. Only approaching (J2, 1 point) and inflection (J3, 2 points) qualify. Each ticker appears once at its strongest eligible stage.</p><p>One point each for higher sales, positive and rising operating profit, operating margin up at least 0.5 percentage points, and positive and rising two-quarter operating profit. All changes compare with a year earlier. Require the quarterly profit test and at least three checks. Ties favour more checks, then margin improvement, sales growth and ticker. Keep up to ten.</p><p>Rounded Screener figures or issuer results. Sector stages are indicative. This screen does not test valuation, cash flow or the source of earnings growth. Recalculated from saved quarterly inputs, without live data feeds.</p>'+
 (missing.length?'<p>Missing comparable figures · '+missing.map(x=>x.name).join(', ')+'</p>':'')+'</details>';
}
// Clarify legal names that might otherwise look like industry labels.
function companyName(x){
 return ({INVPRECQ:'Investment & Precision Castings Ltd',HARSHA:'Harsha Engineers International Ltd',ROLEXRINGS:'Rolex Rings Ltd'})[x.ticker]||x.name;
}
function drawCompanies(){
 const b=current(),head=modeNav(true)+legend(1);
 if(!b){panel.innerHTML=head+'<p>No snapshot for this quarter.</p>';return}
 const only=itOnly&&b.itCompanies;
 const pool=b.all.concat(b.itCompanies||[]);
 const list=pool.filter(x=>(only?b.itCompanies.includes(x):x.timing)&&matches([x.ticker,x.name,companyName(x),x.theme].join(' ')));
 const sets=labels[1].map((_,k)=>list.filter(x=>b.earnings[x.ticker]?.marks[3][0]===k+1));
 const remaining=list.filter(x=>!b.earnings[x.ticker]?.marks[3][0]);
 const active=list.find(x=>x.ticker===companyPick)||sets[2][0]||list.find(x=>x.m)||list[0];
 const item=x=>'<button class="jcItem companyLabel" aria-pressed="'+(active===x)+'" onclick="chooseCompany('+pool.indexOf(x)+')"><strong>'+companyName(x)+'</strong><small>'+x.ticker+'</small></button>';
 const y=[88,153,144,83,22];
 const marks=sets.map((set,k)=>{
  const x=100+200*k;
  return '<line x1="'+x+'" x2="'+x+'" y1="'+y[k]+'" y2="191" stroke="#9cb1c8" stroke-dasharray="4 5"/><circle cx="'+x+'" cy="'+y[k]+'" r="18" fill="'+(k===2?'#007661':'#143d78')+'" stroke="white" stroke-width="3"/><text x="'+x+'" y="'+(y[k]+6)+'" font-size="17" text-anchor="middle" fill="white" font-weight="700">'+set.length+'</text>'
 }).join('');
 const chart='<div class="jcScroll"><div class="jcBody"><svg viewBox="0 0 1000 194" role="img" aria-label="Earnings stages. Counts and companies are listed below."><defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="#b7d7ff" stop-opacity=".6"/><stop offset="1" stop-color="#edf6ff" stop-opacity=".15"/></linearGradient></defs><rect x="402" width="196" height="194" fill="#e4f7f0" rx="12"/><path d="M20 47 Q60 71 100 88 C190 126 220 144 300 153 Q400 165 500 144 C575 129 641 104 700 83 S834 33 900 22 Q938 15 981 12 V194 H20Z" fill="url(#fade)"/><path d="M20 47 Q60 71 100 88 C190 126 220 144 300 153 Q400 165 500 144 C575 129 641 104 700 83 S834 33 900 22 Q938 15 981 12" fill="none" stroke="#275fa7" stroke-width="5" stroke-linecap="round"/><path d="M405 157 Q453 154 500 144 Q548 134 595 119" fill="none" stroke="#007661" stroke-width="6"/><text x="500" y="35" text-anchor="middle" fill="#006b55" font-size="14" font-weight="700">REVIEW FIRST</text>'+marks+'</svg><div class="jcColumns">'+sets.map((set,k)=>'<div><h3>J'+(k+1)+' · '+labels[1][k]+'</h3>'+set.map(item).join('')+'</div>').join('')+'</div></div></div>';
 panel.innerHTML=head+'<div class="jcBox"><div class="key">'+(only?'IT · All five themes':'J2 and J3 sectors')+' · '+list.length+' companies · '+b.months[7]+'</div><h2>Operating profit acceleration</h2><p>Select a company to see its quarterly results and microsector.</p>'+(only?'<p>Rounded ₹ crore figures. ESDS has five quarters. Private participants are shown separately.</p>':'')+''+chart+(remaining.length?'<p>Unstaged · Private or missing comparisons</p><div class="grid">'+remaining.map(item).join('')+'</div>':'')+'</div>'+(active?'<article id="evidence"><h2>'+companyName(active)+' <span class="pill">'+active.ticker+'</span></h2>'+detailHTML(active)+'</article>':'')+rules;
}
function chooseCompany(i){companyPick=current().all.concat(current().itCompanies||[])[i].ticker;draw();$('#evidence').scrollIntoView({block:'start'})}
function inspectTheme(i){
 pick=i;draw();document.getElementById('evidence').scrollIntoView({block:'nearest'});
}
function drawCurve(rows){
 const period=reviews[q.selectedIndex]||{};
 const only=itOnly&&current()?.itCompanies;const all=rows.filter(r=>!only||r.g===3).map(r=>({...r,v:period[r.a[0]]}));
 if(!all.length){panel.innerHTML=modeNav(false)+legend(0)+'<div class="lead">No research added for this quarter yet.</div>';return}
 const query=input.value.trim().toLowerCase();
 const visible=all.filter(r=>!query||r.a.flat(3).join(' ').toLowerCase().includes(query));
 const sets=stages.map((_,k)=>visible.filter(r=>r.v?.[0]===k));
 const missing=visible.filter(r=>!r.v);
 const options=focusOnly?sets[2]:visible;
 const active=options.find(r=>r.i===pick)||sets[2][0]||options[0];
 const y=[88,153,144,83,22];
 const marks=sets.map((set,k)=>{
  const x=100+200*k;
  return '<line x1="'+x+'" x2="'+x+'" y1="'+y[k]+'" y2="191" stroke="#9cb1c8" stroke-dasharray="4 5"/><circle cx="'+x+'" cy="'+y[k]+'" r="18" fill="'+(k===2?'#007661':'#143d78')+'" stroke="white" stroke-width="3"/><text x="'+x+'" y="'+(y[k]+6)+'" font-size="17" text-anchor="middle" fill="white" font-weight="700">'+set.length+'</text>'
 }).join('');
 const item=r=>'<button type="button" class="jcItem" aria-pressed="'+(active===r)+'" onclick="inspectTheme('+r.i+')" title="'+r.a[0]+'">'+(r.v?.[1]||r.a[0])+'</button>';
 const chart='<div class="jcScroll"><div class="jcBody"><svg viewBox="0 0 1000 194" role="img" aria-label="Commercial development from investment through inflection to scale. Counts and sectors are listed below."><defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="#b7d7ff" stop-opacity=".6"/><stop offset="1" stop-color="#edf6ff" stop-opacity=".15"/></linearGradient></defs><rect x="402" width="196" height="194" fill="#e4f7f0" rx="12"/><path d="M20 47 Q60 71 100 88 C190 126 220 144 300 153 Q400 165 500 144 C575 129 641 104 700 83 S834 33 900 22 Q938 15 981 12 V194 H20Z" fill="url(#fade)"/><path d="M20 47 Q60 71 100 88 C190 126 220 144 300 153 Q400 165 500 144 C575 129 641 104 700 83 S834 33 900 22 Q938 15 981 12" fill="none" stroke="#275fa7" stroke-width="5" stroke-linecap="round"/><path d="M405 157 Q453 154 500 144 Q548 134 595 119" fill="none" stroke="#007661" stroke-width="6"/><text x="500" y="35" text-anchor="middle" fill="#006b55" font-size="14" font-weight="700">REVIEW FIRST</text>'+marks+'</svg><div class="jcColumns">'+sets.map((set,k)=>'<div><h3>J'+(k+1)+' · '+stages[k]+'</h3>'+set.map(item).join('')+'</div>').join('')+'</div></div></div>';
 let evidence='';
 if(active){
  const {a,i,g,v}=active;
  evidence='<article id="evidence"><div class="key">'+groups[g]+' · '+(v?stages[v[0]]:'Awaiting review')+' · '+a[3].length+' companies</div><h2>'+a[0]+'</h2><div class="jcFacts"><p><b>Why here</b>'+(v?v[2]:'No dated evidence yet.')+'</p><p><b>What to verify</b>'+(v?v[3]:a[2])+'</p></div><div class="row">'+(v?'<a href="'+v[4]+'" target="_blank" rel="noopener noreferrer">Source disclosure ↗</a>':'')+'<button onclick="view('+i+')">Explore companies →</button></div></article>'
 }
 panel.innerHTML=modeNav(false)+legend(0)+'<div class="jcBox"><div class="row"><div><div class="key">'+(only?'IT':'All categories')+' · '+visible.length+' themes</div><h2>Commercial J-curve</h2></div><button id="focusToggle" aria-pressed="'+focusOnly+'" onclick="focusOnly=!focusOnly;pick=-1;draw()">'+(focusOnly?'Show all stages':'Inflection only · '+sets[2].length)+'</button></div><p>' + current().review + ' review · Indicative stages based on company disclosures. Select a theme to see the evidence.</p>'+
 (!options.length?'<div class="lead">No matching themes in this view.</div>':focusOnly?'<div class="jcShort">'+sets[2].map(item).join('')+'</div>':chart)+
 (!focusOnly&&missing.length?'<h3>Awaiting review</h3>'+missing.map(item).join(''):'')+
 '<small>Left to right · Commercial progress. Height illustrates the investment and payback cycle. Numbers count themes, not scores.</small></div>'+evidence+
 '<details class="jcBox"><summary>How we place a theme</summary><p>Build-out covers new investment and testing. Approaching means trials, orders or capacity with delivery still to prove. Inflection flags early conversion into shipments, earnings or a new contracted programme. Scaling reflects substantial realised business. Established means a large existing commercial base.</p><p>These are research judgements, often based on one company. Review other suppliers, repeat demand and cash margins before shortlisting. An inflection is a candidate for investigation, not a buy signal. Research priorities on the cards stay independent.</p></details>'
}

let group=new URLSearchParams(location.search).get('sector')==='IT'?3:0,detail=-1;
let itOnly=group===3;
function scopeIT(on){itOnly=on;pick=-1;companyPick='';focusOnly=false;input.value='';group=on?3:0;draw()}
function seeIT(target,t=''){itOnly=true;group=3;companyPick=t;pick=-1;if(location.hash==='#'+target)route(target);else location.hash=target}
function itLinks(){return '<div class="switch"><a href="#jcurve" onclick="seeIT(&quot;jcurve&quot;);return false">Sector J-curve</a><a href="#company" onclick="seeIT(&quot;company&quot;);return false">Company J-curve</a></div>'}
function itStage(t){
 const b=current(),x=b.itCompanies.find(c=>c.ticker===t);
 if(x.privateCompany)return '<p>Private · Earnings stage unavailable</p>';
 return '<button onclick="seeIT(&quot;company&quot;,&quot;'+t+'&quot;)">Company '+transition(x)+' →</button>'
}
function go(i){itOnly=i===3;companyPick='';group=i;detail=-1;input.value='';draw();window.scrollTo(0,0)}
function view(i){detail=i;draw();window.scrollTo(0,0)}
function closeSearch(){input.value='';form.hidden=true;toggle.setAttribute('aria-expanded','false');toggle.focus();draw()}
toggle.onclick=()=>{if(!form.hidden)return closeSearch();form.hidden=false;toggle.setAttribute('aria-expanded','true');input.focus()};
document.onkeydown=e=>{if(e.key==='Escape'&&!form.hidden){e.preventDefault();closeSearch()}};
form.onsubmit=e=>e.preventDefault();input.oninput=()=>{detail=-1;draw()};q.onchange=()=>{pick=-1;companyPick='';starOnly=false;focusOnly=false;go(group)};
$('.brand').onclick=e=>{group=0;route('')};
function draw(){
 sources=current()?.sources||[];
 const rows=quarters[q.selectedIndex].map(([g,...a],i)=>({a,i,g}));
 document.querySelectorAll('.sections a').forEach((a,i)=>a.setAttribute('aria-current',paths[i]===(dvPage==='company'?'jcurve':dvPage)?'page':'false'));
 const watch=dvPage==='satellite'||dvPage==='ipo'||dvPage==='sunrise';
 tabs.hidden=curve||watch;

 $('main h1').textContent=dvPage==='ipo'?'IPO Watchlist':dvPage==='sunrise'?'Sunrise Watchlist':dvPage==='company'?'Company J-curve':curve?'Sector J-curve':'Sector research';
 q.hidden=dvPage==='satellite';$('main .top .key').textContent=q.hidden?'Dhanvarsha · Weekly review':'Sunrise sectors · Quarterly review';if(q.hidden){$('main h1').textContent='Satellite Portfolio';return drawSatellite()}if(dvPage==='ipo')return drawIPO();
 if(dvPage==='sunrise'&&detail<0)return drawWeekly(rows);
 if(dvPage==='company'&&detail<0)return drawCompanies();
 if(curve&&detail<0)return drawCurve(rows);
 tabs.innerHTML=groups.map((g,i)=>'<button aria-pressed="'+(group===i)+'" class="'+(group===i?'active':'')+'" onclick="go('+i+')">'+g+' · '+rows.filter(r=>r.g===i).length+'</button>').join('');
 const term=input.value.trim().toLowerCase();
 if(detail>=0){
 const [name,desc,question,companies]=rows[detail].a;
 panel.innerHTML='<button class="back" onclick="view(-1)">← Back to '+(dvPage==='sunrise'?'watchlist':curve?'J-curve':'themes')+'</button><div class="key">'+groups[rows[detail].g]+' · '+companies.length+' companies'+(detail<2?' · Priority 0'+(detail+1):'')+'</div><h1>'+name+'</h1>'+(rows[detail].g===3&&current().itCompanies?itLinks()+'<p>Sector '+badge(current().reviews[name][0]+1)+' · Porter '+rows[detail].a[4]+'/25 · Company results through Sep 2026</p>':'')+'<div class="lead"><span class="key">Research question</span><p>'+question+'</p></div><div class="grid">'+companies.map(([ticker,n,model,scope,role,ref])=>'<article class="card"><div class="row"><span class="pill">'+ticker+'</span><small>'+model+'</small></div><h2>'+n+'</h2><p><b>Business model</b>'+(role?scope:model)+'</p><p><b>'+(role?'How it participates':'Exposure to verify')+'</b>'+(role||scope)+'</p>'+(rows[detail].g===3&&current().itCompanies?itStage(ticker):'')+(ref?'<div class="foot"><a href="'+sources[ref]+'" target="_blank" rel="noopener noreferrer">Company disclosure ↗</a></div>':'')+'</article>').join('')+'</div>';return}
 const list=rows.filter(r=>term?r.a.flat(3).join(" ").toLowerCase().includes(term):r.g===group);
 const count=new Set(list.flatMap(r=>r.a[3].map(c=>c[0]))).size;
 panel.innerHTML=(group===3&&current()?.itCompanies?itLinks()+'<p>2 Jan 2027 · Select a theme or compare all five. Earnings use rounded ₹ crore figures through Sep 2026.</p>':'')+'<div class="top"><p>'+(term?'Across categories':groups[group])+' · '+list.length+' themes · '+count+' distinct companies</p><small>'+(current()?(group===3&&current().itCompanies?'2 Jan 2027':current().review)+' review':'')+'</small></div>'+(list.length?'<div class="grid">'+list.map(({a:[name,desc,question,c],i,g})=>'<button class="card '+(i===0?'primary':'')+'" onclick="view('+i+')"><div class="row"><span class="pill">'+(i<2?'PRIORITY 0'+(i+1):groups[g].toUpperCase())+'</span><small>'+c.length+' companies</small></div><h2>'+name+'</h2>'+(g===3&&current().itCompanies?badge(current().reviews[name][0]+1):'')+'<p>'+desc+'</p><div class="foot"><span>Explore companies</span><span>→</span></div></button>').join('')+'</div>':'<div class="lead">'+(term?'No matching themes.':'No research added for this selection yet.')+'</div>');
}
draw();
</script></body></html>`;
}
export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/') return new Response(null,{status:404});
    if (!['GET','HEAD'].includes(request.method)) return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
    const settings = await env.DB.prepare('SELECT name, tagline FROM site_settings WHERE id = 1').first();
    if (!settings) return new Response('Setup incomplete',{status:503});
    const history=await archive(env.DB);const weeks=await weeklyArchive(env.DB,history);
    return new Response(request.method === 'HEAD' ? null : page(settings,history.map(withIT),weeks),{headers:{
      'Content-Type':'text/html; charset=utf-8',
      'Cache-Control':'no-store',
      'X-Robots-Tag':'noindex, nofollow',
      'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
    }});
  }
};
