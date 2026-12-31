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

function page(settings,history) {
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
</style></head>
<body>
<header><nav aria-label="Main">
<svg aria-hidden="true" width="36" height="36" viewBox="0 0 36 36"><rect fill="#0d3677" width="36" height="36" rx="10"/><path d="M18 7Q22.5 11 18 15Q13.5 11 18 7Z" fill="white"/><path d="M18 29Q13.5 25 18 21Q22.5 25 18 29Z" fill="white"/><path d="M7 18Q11 13.5 15 18Q11 22.5 7 18Z" fill="white"/><path d="M29 18Q25 22.5 21 18Q25 13.5 29 18Z" fill="white"/><circle cx="18" cy="18" r="3.2" fill="white"/></svg>
<a class="brand" href="#">${name}<span class="tagline"> — ${tagline}</span></a>
<button type="button" aria-label="Search" aria-expanded="false" aria-controls="search"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg></button>
</nav>
<form id="search" role="search" hidden>
<input type="search" autocomplete="off" aria-label="Search Dhanvarsha" placeholder="Search all themes and companies…">
<output aria-live="polite"></output>
</form></header>
<main><div class="top"><div><div class="key">Sunrise sectors · Quarterly review</div><h1>Sector research</h1></div><div class="jcTools"><select aria-label="Financial quarter"><option>Q1 · Apr–Jun 2026</option><option>Q2 · Jul–Sep 2026</option><option>Q3 · Oct–Dec 2026</option><option selected>Q4 · Jan–Mar 2027</option></select></div></div><div class="sections" role="navigation" aria-label="Research pages"><a href="#">Sector cards</a><a href="#jcurve">J-curve</a><a href="#ipo">IPO Watchlist</a><a href="#sunrise">Sunrise Top 10</a></div><div class="tabs"></div><section id="panel"></section><footer>Research priorities · Company inclusion does not establish production volumes, valuation or price strength.</footer></main>
<script>
const $=s=>document.querySelector(s),panel=$('#panel'),tabs=$('.tabs'),q=$('select'),form=$('form'),input=$('input'),toggle=$('nav button');
const historyRows=${JSON.stringify(history).replaceAll('<','\\u003c')};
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
 panel.innerHTML='<div class="lead"><div class="key">Future opportunities · '+list.length+' / 10</div><p>'+(list.length?'' + current().review + ' review · Private watch means no public issue has been confirmed.':'No IPO research saved for this quarter.')+'</p></div><div class="grid">'+(cards|| (list.length?'<p>No matches in this watchlist.</p>':''))+'</div>';
}

const signed=n=>(n>0?'+':'')+n.toFixed(1);
let curve=location.hash==='#jcurve'||location.hash==='#company',pick=-1,focusOnly=false;
const paths=['','jcurve','company','ipo','sunrise'];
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
const modeNav=co=>'<div class="switch"><a href="#jcurve" aria-current="'+(!co)+'">Sector J-curve</a><a href="#company" aria-current="'+co+'">Company J-curve</a></div>';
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
 const url='https://www.screener.in/company/'+encodeURIComponent(b.codes[t]||t)+'/'+(['MACPOWER','INVPRECQ','INDNIPPON'].includes(t)?'':'consolidated/')+'#quarters';
 const body=r?r.changes.map((c,j)=>{
  const old=b.history[t][j],now=b.history[t][j+4];
  const pair=k=>(old?.[k]??'—')+' → '+(now?.[k]??'—');
  return '<tr><td>'+b.months[j]+' → '+b.months[j+4]+'</td><td>'+pair(0)+'</td><td>'+pair(1)+'</td><td>'+pct(c?.sales)+'</td><td>'+(c&&c.op===null?'Loss base':pct(c?.op))+'</td><td>'+(c?signed(c.margin)+' pp':'—')+'</td><td>'+badge(r.marks[j][0])+'</td></tr>';
 }).join(''):'';
 return '<div class="notes"><div class="jcFacts"><p><b>'+x.theme+' · Sector J'+x.stage+'</b>'+x.scope+'</p><p><b>Participation · '+(p?.[0]||'Awaiting review')+'</b>'+(p?.[1]||'No company disclosure attached for this theme.')+' '+(p?link(p[2],'Evidence'):'')+'</p></div>'+
 (r?'<div class="row"><h2>'+transition(x)+' &nbsp; '+r.marks[3][1]+'</h2><small>'+b.history[t].filter(Boolean).length+' / 8 quarters · ₹ crore</small></div><div class="jcScroll"><table><thead><tr><th>Same quarter</th><th>Sales</th><th>Operating profit</th><th>Sales YoY</th><th>Profit YoY</th><th>Margin Δ</th><th>Stage</th></tr></thead><tbody>'+body+'</tbody></table></div>':'')+
 (m?'<p>'+m.pass+' / 4 earnings checks · '+m.checks.map((ok,j)=>(ok?'✓ ':'× ')+['Sales','Operating profit','Margin','Two-quarter profit'][j]).join(' · ')+'</p>':'')+
 '<p>Company results may include other segments. Participation confirms exposure only. '+(r?.marks[3][0]===5?'Review weakening performance before considering an entry.':'')+'</p>'+
 '<div class="row"><button onclick="openTheme('+x.i+')">Explore sector →</button>'+link(url,'Quarterly results')+(t==='MTARTECH'?link('https://mtar.in/wp-content/uploads/2026/10/MTAR-Presentation-Q2FY27.pdf#page=12','Issuer EBITDA'):'')+'</div></div>';
}
const rules='<details class="jcBox"><summary>How eight quarters separate a jump from acceleration</summary><p>Compare four quarters with the same periods a year earlier. The arrows show the previous and latest report stages. Earlier marks are reconstructed from the available window. Profit growth is omitted when the base is zero or negative.</p><p>J1 is a proxy for investment and means non-positive operating profit. J2 flags a recovery or first gain. J3 requires a full window, three consecutive year-on-year gains in both sales and positive operating profit, two successive increases in the profit growth rate and expanding margins in both recent comparisons, latest by at least 0.5 percentage points. The previous stage uses the comparisons available at the time. J4 is repeated growth without that acceleration. J5 flags two slowdowns or stalled sales or profit. These are earnings signals, not proof of investment or maturity.</p><p>Confirmed means a direct product or service. Emerging means an order or qualification. Watch means current exposure is uncertain. Neither the earnings stage nor the evidence label changes the six-point ranking.</p></details>';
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
 const list=b.all.filter(x=>x.timing&&matches([x.ticker,x.name,companyName(x),x.theme].join(' ')));
 const sets=labels[1].map((_,k)=>list.filter(x=>b.earnings[x.ticker]?.marks[3][0]===k+1));
 const remaining=list.filter(x=>!b.earnings[x.ticker]?.marks[3][0]);
 const active=list.find(x=>x.ticker===companyPick)||sets[2][0]||list.find(x=>x.m);
 const item=x=>'<button class="jcItem companyLabel" aria-pressed="'+(active===x)+'" onclick="chooseCompany('+b.all.indexOf(x)+')"><strong>'+companyName(x)+'</strong><small>'+x.ticker+'</small></button>';
 const y=[88,153,144,83,22];
 const marks=sets.map((set,k)=>{
  const x=100+200*k;
  return '<line x1="'+x+'" x2="'+x+'" y1="'+y[k]+'" y2="191" stroke="#9cb1c8" stroke-dasharray="4 5"/><circle cx="'+x+'" cy="'+y[k]+'" r="18" fill="'+(k===2?'#007661':'#143d78')+'" stroke="white" stroke-width="3"/><text x="'+x+'" y="'+(y[k]+6)+'" font-size="17" text-anchor="middle" fill="white" font-weight="700">'+set.length+'</text>'
 }).join('');
 const chart='<div class="jcScroll"><div class="jcBody"><svg viewBox="0 0 1000 194" role="img" aria-label="Earnings stages. Counts and companies are listed below."><defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="#b7d7ff" stop-opacity=".6"/><stop offset="1" stop-color="#edf6ff" stop-opacity=".15"/></linearGradient></defs><rect x="402" width="196" height="194" fill="#e4f7f0" rx="12"/><path d="M20 47 Q60 71 100 88 C190 126 220 144 300 153 Q400 165 500 144 C575 129 641 104 700 83 S834 33 900 22 Q938 15 981 12 V194 H20Z" fill="url(#fade)"/><path d="M20 47 Q60 71 100 88 C190 126 220 144 300 153 Q400 165 500 144 C575 129 641 104 700 83 S834 33 900 22 Q938 15 981 12" fill="none" stroke="#275fa7" stroke-width="5" stroke-linecap="round"/><path d="M405 157 Q453 154 500 144 Q548 134 595 119" fill="none" stroke="#007661" stroke-width="6"/><text x="500" y="35" text-anchor="middle" fill="#006b55" font-size="14" font-weight="700">REVIEW FIRST</text>'+marks+'</svg><div class="jcColumns">'+sets.map((set,k)=>'<div><h3>J'+(k+1)+' · '+labels[1][k]+'</h3>'+set.map(item).join('')+'</div>').join('')+'</div></div></div>';
 panel.innerHTML=head+'<div class="jcBox"><div class="key">J2 and J3 sectors · '+list.length+' companies · '+b.months[7]+'</div><h2>Operating profit acceleration</h2><p>Select a company to see its quarterly results and microsector.</p>'+chart+(remaining.length?'<small>Missing comparisons · '+remaining.map(x=>companyName(x)+' ('+x.ticker+')').join(', ')+'</small>':'')+'</div>'+(active?'<article id="evidence"><h2>'+companyName(active)+' <span class="pill">'+active.ticker+'</span></h2>'+detailHTML(active)+'</article>':'')+rules;
}
function chooseCompany(i){companyPick=current().all[i].ticker;draw();$('#evidence').scrollIntoView({block:'start'})}
function inspectTheme(i){
 pick=i;draw();document.getElementById('evidence').scrollIntoView({block:'nearest'});
}
function drawCurve(rows){
 const period=reviews[q.selectedIndex]||{};
 const all=rows.map(r=>({...r,v:period[r.a[0]]}));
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
 panel.innerHTML=modeNav(false)+legend(0)+'<div class="jcBox"><div class="row"><div><div class="key">All categories · '+visible.length+' themes</div><h2>Commercial J-curve</h2></div><button id="focusToggle" aria-pressed="'+focusOnly+'" onclick="focusOnly=!focusOnly;pick=-1;draw()">'+(focusOnly?'Show all stages':'Inflection only · '+sets[2].length)+'</button></div><p>' + current().review + ' review · Indicative stages based on company disclosures. Select a theme to see the evidence.</p>'+
 (!options.length?'<div class="lead">No matching themes in this view.</div>':focusOnly?'<div class="jcShort">'+sets[2].map(item).join('')+'</div>':chart)+
 (!focusOnly&&missing.length?'<h3>Awaiting review</h3>'+missing.map(item).join(''):'')+
 '<small>Left to right · Commercial progress. Height illustrates the investment and payback cycle. Numbers count themes, not scores.</small></div>'+evidence+
 '<details class="jcBox"><summary>How we place a theme</summary><p>Build-out covers new investment and testing. Approaching means trials, orders or capacity with delivery still to prove. Inflection flags early conversion into shipments, earnings or a new contracted programme. Scaling reflects substantial realised business. Established means a large existing commercial base.</p><p>These are research judgements, often based on one company. Review other suppliers, repeat demand and cash margins before shortlisting. An inflection is a candidate for investigation, not a buy signal. Research priorities on the cards stay independent.</p></details>'
}

let group=0,detail=-1;
function go(i){group=i;detail=-1;input.value='';draw();window.scrollTo(0,0)}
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
 const watch=dvPage==='ipo'||dvPage==='sunrise';
 tabs.hidden=curve||watch;

 $('main h1').textContent=dvPage==='ipo'?'IPO Watchlist':dvPage==='sunrise'?'Sunrise Watchlist':dvPage==='company'?'Company J-curve':curve?'Sector J-curve':'Sector research';
 if(dvPage==='ipo')return drawIPO();
 if(dvPage==='sunrise'&&detail<0)return drawSun(rows);
 if(dvPage==='company'&&detail<0)return drawCompanies();
 if(curve&&detail<0)return drawCurve(rows);
 tabs.innerHTML=groups.map((g,i)=>'<button aria-pressed="'+(group===i)+'" class="'+(group===i?'active':'')+'" onclick="go('+i+')">'+g+' · '+rows.filter(r=>r.g===i).length+'</button>').join('');
 const term=input.value.trim().toLowerCase();
 if(detail>=0){
 const [name,desc,question,companies]=rows[detail].a;
 panel.innerHTML='<button class="back" onclick="view(-1)">← Back to '+(dvPage==='sunrise'?'watchlist':curve?'J-curve':'themes')+'</button><div class="key">'+groups[rows[detail].g]+' · '+companies.length+' companies'+(detail<2?' · Priority 0'+(detail+1):'')+'</div><h1>'+name+'</h1><div class="lead"><span class="key">Research question</span><p>'+question+'</p></div><div class="grid">'+companies.map(([ticker,n,model,scope,role,ref])=>'<article class="card"><div class="row"><span class="pill">'+ticker+'</span><small>'+model+'</small></div><h2>'+n+'</h2><p><b>Business model</b>'+(role?scope:model)+'</p><p><b>'+(role?'How it participates':'Exposure to verify')+'</b>'+(role||scope)+'</p>'+(ref?'<div class="foot"><a href="'+sources[ref]+'" target="_blank" rel="noopener noreferrer">Company disclosure ↗</a></div>':'')+'</article>').join('')+'</div>';return}
 const list=rows.filter(r=>term?r.a.flat(3).join(" ").toLowerCase().includes(term):r.g===group);
 const count=new Set(list.flatMap(r=>r.a[3].map(c=>c[0]))).size;
 panel.innerHTML='<div class="top"><p>'+(term?'Across categories':groups[group])+' · '+list.length+' themes · '+count+' distinct companies</p><small>'+(current()?current().review+' review':'')+'</small></div>'+(list.length?'<div class="grid">'+list.map(({a:[name,desc,question,c],i,g})=>'<button class="card '+(i===0?'primary':'')+'" onclick="view('+i+')"><div class="row"><span class="pill">'+(i<2?'PRIORITY 0'+(i+1):groups[g].toUpperCase())+'</span><small>'+c.length+' companies</small></div><h2>'+name+'</h2><p>'+desc+'</p><div class="foot"><span>Explore companies</span><span>→</span></div></button>').join('')+'</div>':'<div class="lead">'+(term?'No matching themes.':'No research added for this selection yet.')+'</div>');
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
    return new Response(request.method === 'HEAD' ? null : page(settings,await archive(env.DB)),{headers:{
      'Content-Type':'text/html; charset=utf-8',
      'Cache-Control':'no-store',
      'X-Robots-Tag':'noindex, nofollow',
      'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
    }});
  }
};
