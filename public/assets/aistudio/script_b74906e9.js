
(() => {
  const clamp=(v,mn,mx)=>Math.max(mn,Math.min(mx,v)),lerp=(a,b,t)=>a+(b-a)*t;
  const vibrateSafe=ms=>{try{if(navigator.vibrate)navigator.vibrate(ms);}catch(e){}};
  const hexToRgb=h=>{const x=h.replace('#','');return[parseInt(x.slice(0,2),16),parseInt(x.slice(2,4),16),parseInt(x.slice(4,6),16)];};
  const lerpColor=(h1,h2,t)=>{const a=hexToRgb(h1),b=hexToRgb(h2);return`rgb(${Math.round(lerp(a[0],b[0],t))},${Math.round(lerp(a[1],b[1],t))},${Math.round(lerp(a[2],b[2],t))})`;};
  function roundRectPath(c,x,y,w,h,r){
    const d=Array.isArray(r)?r:[r,r,r,r];c.beginPath();c.moveTo(x+d[0],y);c.lineTo(x+w-d[1],y);
    c.quadraticCurveTo(x+w,y,x+w,y+d[1]);c.lineTo(x+w,y+h-d[2]);c.quadraticCurveTo(x+w,y+h,x+w-d[2],y+h);
    c.lineTo(x+d[3],y+h);c.quadraticCurveTo(x,y+h,x,y+h-d[3]);c.lineTo(x,y+d[0]);c.quadraticCurveTo(x,y,x+d[0],y);c.closePath();
  }

  // === AUTO LANDSCAPE + STAGE COORDS ===
  function updateAutoLandscape(){document.body.classList.toggle('force-landscape',window.innerHeight>window.innerWidth);resizeCanvas();}
  const isForcedLandscape=()=>document.body.classList.contains('force-landscape');
  const toStageXY=(cx,cy)=>isForcedLandscape()?{x:cy,y:window.innerWidth-cx}:{x:cx,y:cy};
  function getStageRect(el){
    const r=el.getBoundingClientRect();if(!isForcedLandscape())return r;
    const W=window.innerWidth;return{left:r.top,right:r.bottom,top:W-r.right,bottom:W-r.left,width:r.height,height:r.width};
  }
  async function tryNativeLandscape(){
    try{if(document.documentElement.requestFullscreen&&!document.fullscreenElement)await document.documentElement.requestFullscreen();if(screen.orientation&&screen.orientation.lock)await screen.orientation.lock('landscape');}catch(e){}
    updateAutoLandscape();
  }

  // === 34 VEHICLES (TRUCKS 10-GEAR | ROAD 5-GEAR | 4 AEROPLANES) ===
  const T_RAT={'-1':-8.4,'0':0,'1':11.5,'2':8.1,'3':5.7,'4':4.05,'5':2.95,'6':2.20,'7':1.66,'8':1.26,'9':.96,'10':.74};
  const VEHICLES=[
    {id:'indian_art',cat:'truck',gears:10,name:'Indian Art Truck',sub:'10-Speed | Taj & Folk Art',baseMass:6500,idleRpm:620,maxRpm:3500,wheelR:.50,finalDrive:3.85,ratios:T_RAT,torque:1.5,sound:'indian_art',horn:'air_indian',color:'#0284c7',color2:'#facc15',defaultTrailer:'none'},
    {id:'eicher_cage',cat:'truck',gears:10,name:'Eicher Pro Cage',sub:'10-Speed | Orange Carrier',baseMass:6000,idleRpm:640,maxRpm:3600,wheelR:.48,finalDrive:3.75,ratios:T_RAT,torque:1.48,sound:'eicher_cage',horn:'air_indian',color:'#ea580c',color2:'#facc15',defaultTrailer:'none'},
    {id:'leyland_tipper',cat:'truck',gears:10,name:'Leyland Tipper 10W',sub:'10-Speed | 4-Axle Dumper',baseMass:9000,idleRpm:580,maxRpm:3300,wheelR:.52,finalDrive:4.1,ratios:T_RAT,torque:1.75,sound:'leyland_tipper',horn:'air_deep',color:'#f8fafc',color2:'#475569',defaultTrailer:'none'},
    {id:'red_container',cat:'truck',gears:10,name:'Red 8W Container',sub:'10-Speed | Red Cab Box',baseMass:8200,idleRpm:630,maxRpm:3500,wheelR:.50,finalDrive:3.8,ratios:T_RAT,torque:1.62,sound:'red_container',horn:'air_dual',color:'#ef4444',color2:'#cbd5e1',defaultTrailer:'none'},
    {id:'semi_usa',cat:'truck',gears:10,name:'Red Long-Nose Semi',sub:'10-Speed | Chrome Heavy',baseMass:9500,idleRpm:560,maxRpm:3200,wheelR:.54,finalDrive:3.65,ratios:T_RAT,torque:1.95,sound:'semi_usa',horn:'air_deep',color:'#dc2626',color2:'#e2e8f0',defaultTrailer:'container'},
    {id:'semi_euro_wb',cat:'truck',gears:10,name:'Euro White/Black Semi',sub:'10-Speed | Actros Liner',baseMass:8800,idleRpm:600,maxRpm:3400,wheelR:.52,finalDrive:3.6,ratios:T_RAT,torque:1.85,sound:'semi_euro_wb',horn:'air_dual',color:'#f8fafc',color2:'#1e293b',defaultTrailer:'container'},
    {id:'semi_euro_blue',cat:'truck',gears:10,name:'Blue Euro Liner',sub:'10-Speed | Royal DAF Semi',baseMass:8800,idleRpm:600,maxRpm:3400,wheelR:.52,finalDrive:3.6,ratios:T_RAT,torque:1.85,sound:'semi_euro_blue',horn:'air_dual',color:'#2563eb',color2:'#60a5fa',defaultTrailer:'container'},
    {id:'scorpio',cat:'car',gears:5,name:'Black Scorpio SUV',sub:'5-Speed | Muscular Diesel',baseMass:1950,idleRpm:750,maxRpm:4800,wheelR:.36,finalDrive:4.0,ratios:{'-1':-3.8,'0':0,'1':4.1,'2':2.4,'3':1.55,'4':1.1,'5':.85},torque:1.95,sound:'scorpio',horn:'car_dual',color:'#0f172a',color2:'#94a3b8'},
    {id:'landcruiser',cat:'car',gears:5,name:'White Land Cruiser',sub:'5-Speed | Pearl Prado 4x4',baseMass:2300,idleRpm:700,maxRpm:4600,wheelR:.38,finalDrive:3.8,ratios:{'-1':-3.9,'0':0,'1':4.0,'2':2.3,'3':1.5,'4':1.08,'5':.82},torque:2.15,sound:'landcruiser',horn:'car_dual',color:'#f8fafc',color2:'#64748b'},
    {id:'prado_gold',cat:'car',gears:5,name:'Champagne Prado SUV',sub:'5-Speed | Luxury 4x4',baseMass:2250,idleRpm:700,maxRpm:4600,wheelR:.38,finalDrive:3.8,ratios:{'-1':-3.9,'0':0,'1':4.0,'2':2.3,'3':1.5,'4':1.08,'5':.82},torque:2.1,sound:'prado_gold',horn:'car_dual',color:'#d6d3c4',color2:'#475569'},
    {id:'yellow_gt',cat:'car',gears:5,name:'Yellow GT Supercar',sub:'5-Speed | 8000 RPM Coupe',baseMass:1450,idleRpm:950,maxRpm:8000,wheelR:.33,finalDrive:3.6,ratios:{'-1':-3.2,'0':0,'1':3.3,'2':2.1,'3':1.45,'4':1.1,'5':.84},torque:2.8,sound:'yellow_gt',horn:'car_dual',color:'#facc15',color2:'#0f172a'},
    {id:'swift',cat:'car',gears:5,name:'Swift Hatchback',sub:'5-Speed | Light Petrol',baseMass:980,idleRpm:800,maxRpm:6500,wheelR:.30,finalDrive:4.0,ratios:{'-1':-3.5,'0':0,'1':3.5,'2':2.05,'3':1.38,'4':1.0,'5':.78},torque:1.65,sound:'swift',horn:'car_beep',color:'#2563eb',color2:'#1e293b'},
    {id:'city',cat:'car',gears:5,name:'City Sedan',sub:'5-Speed | Smooth i-VTEC',baseMass:1200,idleRpm:780,maxRpm:7000,wheelR:.31,finalDrive:4.0,ratios:{'-1':-3.4,'0':0,'1':3.4,'2':1.95,'3':1.3,'4':.98,'5':.75},torque:1.8,sound:'city',horn:'car_beep',color:'#475569',color2:'#e2e8f0'},
    {id:'gold_coach',cat:'bus',gears:5,name:'Golden Luxury Coach',sub:'5-Speed | Tourist Volvo',baseMass:11500,idleRpm:580,maxRpm:3000,wheelR:.52,finalDrive:3.7,ratios:{'-1':-4.8,'0':0,'1':5.0,'2':3.0,'3':1.9,'4':1.25,'5':.86},torque:1.8,sound:'gold_coach',horn:'air_deep',color:'#eab308',color2:'#92400e'},
    {id:'white_volvo',cat:'bus',gears:5,name:'White AC Volvo 3-Axle',sub:'5-Speed | 6-Wheel Sleeper',baseMass:12000,idleRpm:580,maxRpm:3000,wheelR:.52,finalDrive:3.7,ratios:{'-1':-4.8,'0':0,'1':5.0,'2':3.0,'3':1.9,'4':1.25,'5':.86},torque:1.85,sound:'white_volvo',horn:'air_deep',color:'#f8fafc',color2:'#1e293b'},
    {id:'blue_metro',cat:'bus',gears:5,name:'Blue City Metro Bus',sub:'5-Speed | Low-Floor CNG',baseMass:9800,idleRpm:650,maxRpm:3300,wheelR:.48,finalDrive:4.1,ratios:{'-1':-5.0,'0':0,'1':5.2,'2':3.2,'3':2.0,'4':1.35,'5':.94},torque:1.5,sound:'blue_metro',horn:'air_dual',color:'#f8fafc',color2:'#0284c7'},
    {id:'green_mini',cat:'bus',gears:5,name:'Green/White Mini Bus',sub:'5-Speed | City Shuttle',baseMass:6500,idleRpm:650,maxRpm:3500,wheelR:.44,finalDrive:4.2,ratios:{'-1':-5.0,'0':0,'1':5.1,'2':3.1,'3':1.95,'4':1.3,'5':.90},torque:1.45,sound:'green_mini',horn:'air_dual',color:'#059669',color2:'#f8fafc'},
    {id:'stbus',cat:'bus',gears:5,name:'Roadways ST Bus',sub:'5-Speed | Roof-Rack State',baseMass:9200,idleRpm:600,maxRpm:3200,wheelR:.50,finalDrive:4.4,ratios:{'-1':-5.4,'0':0,'1':5.6,'2':3.4,'3':2.15,'4':1.4,'5':.98},torque:1.45,sound:'stbus',horn:'air_indian',color:'#dc2626',color2:'#fef3c7'},
    {id:'schoolbus',cat:'bus',gears:5,name:'Yellow School Bus',sub:'5-Speed | Long-Nose Bus',baseMass:7800,idleRpm:640,maxRpm:3400,wheelR:.46,finalDrive:4.2,ratios:{'-1':-5.1,'0':0,'1':5.2,'2':3.1,'3':2.0,'4':1.32,'5':.92},torque:1.4,sound:'schoolbus',horn:'air_dual',color:'#facc15',color2:'#1e293b'},
    {id:'swaraj735',cat:'tractor',gears:5,name:'Swaraj 735 XT',sub:'5-Speed | Desi Phut-Phut',baseMass:2300,idleRpm:500,maxRpm:2300,wheelR:.62,finalDrive:5.8,ratios:{'-1':-6.2,'0':0,'1':6.5,'2':4.0,'3':2.6,'4':1.7,'5':1.2},torque:1.75,sound:'swaraj735',horn:'tractor_horn',color:'#0284c7',color2:'#fef3c7',defaultTrailer:'trolley'},
    {id:'nh3032',cat:'tractor',gears:5,name:'New Holland 3032',sub:'5-Speed | Blue/White Farm',baseMass:2500,idleRpm:530,maxRpm:2450,wheelR:.62,finalDrive:5.7,ratios:{'-1':-6.1,'0':0,'1':6.3,'2':3.9,'3':2.5,'4':1.65,'5':1.15},torque:1.8,sound:'nh3032',horn:'tractor_horn',color:'#1d4ed8',color2:'#f8fafc',defaultTrailer:'trolley'},
    {id:'johndeere',cat:'tractor',gears:5,name:'John Deere AC Cab',sub:'5-Speed | Mega Tractor',baseMass:4200,idleRpm:580,maxRpm:2600,wheelR:.68,finalDrive:5.3,ratios:{'-1':-5.9,'0':0,'1':6.0,'2':3.7,'3':2.35,'4':1.55,'5':1.08},torque:2.05,sound:'johndeere',horn:'tractor_horn',color:'#16a34a',color2:'#facc15',defaultTrailer:'trolley'},
    {id:'nh_heavy',cat:'tractor',gears:5,name:'Blue Heavy AC Tractor',sub:'5-Speed | 4WD Farm Giant',baseMass:4400,idleRpm:580,maxRpm:2650,wheelR:.68,finalDrive:5.3,ratios:{'-1':-5.9,'0':0,'1':6.0,'2':3.7,'3':2.35,'4':1.55,'5':1.08},torque:2.1,sound:'nh_heavy',horn:'tractor_horn',color:'#1d4ed8',color2:'#facc15',defaultTrailer:'trolley'},
    {id:'blue_r1',cat:'bike',gears:5,name:'Blue R1 Superbike',sub:'5-Speed | 12k RPM Sport',baseMass:205,idleRpm:1300,maxRpm:12000,wheelR:.31,finalDrive:2.7,ratios:{'-1':-2.8,'0':0,'1':2.8,'2':2.0,'3':1.55,'4':1.25,'5':1.02},torque:3.45,sound:'blue_r1',horn:'bike_horn',color:'#0284c7',color2:'#eab308'},
    {id:'naked_blk',cat:'bike',gears:5,name:'Black Naked Fighter',sub:'5-Speed | Gold Forks',baseMass:198,idleRpm:1200,maxRpm:10500,wheelR:.31,finalDrive:2.9,ratios:{'-1':-2.9,'0':0,'1':3.0,'2':2.1,'3':1.58,'4':1.24,'5':.98},torque:2.9,sound:'naked_blk',horn:'bike_horn',color:'#1e293b',color2:'#eab308'},
    {id:'cruiser',cat:'bike',gears:5,name:'Chrome V-Twin Cruiser',sub:'5-Speed | Deep Rumble',baseMass:295,idleRpm:850,maxRpm:5600,wheelR:.32,finalDrive:3.4,ratios:{'-1':-3.1,'0':0,'1':3.3,'2':2.15,'3':1.5,'4':1.15,'5':.92},torque:2.15,sound:'cruiser',horn:'bike_horn',color:'#0f172a',color2:'#e2e8f0'},
    {id:'splendor_red',cat:'bike',gears:5,name:'Splendor+ Red/Silver',sub:'5-Speed | Classic 100cc',baseMass:112,idleRpm:1100,maxRpm:7500,wheelR:.28,finalDrive:4.0,ratios:{'-1':-3.0,'0':0,'1':3.4,'2':2.15,'3':1.55,'4':1.18,'5':.95},torque:1.65,sound:'splendor_red',horn:'bike_horn',color:'#dc2626',color2:'#cbd5e1'},
    {id:'splendor_blk',cat:'bike',gears:5,name:'Splendor+ Black/Blue',sub:'5-Speed | Hero Edition',baseMass:112,idleRpm:1100,maxRpm:7500,wheelR:.28,finalDrive:4.0,ratios:{'-1':-3.0,'0':0,'1':3.4,'2':2.15,'3':1.55,'4':1.18,'5':.95},torque:1.65,sound:'splendor_blk',horn:'bike_horn',color:'#0f172a',color2:'#3b82f6'},
    {id:'passion_red',cat:'bike',gears:5,name:'Passion XPro Red',sub:'5-Speed | Sporty 110cc',baseMass:118,idleRpm:1100,maxRpm:7800,wheelR:.28,finalDrive:3.9,ratios:{'-1':-3.0,'0':0,'1':3.35,'2':2.12,'3':1.52,'4':1.16,'5':.93},torque:1.75,sound:'passion_red',horn:'bike_horn',color:'#ef4444',color2:'#1e293b'},
    {id:'bullet',cat:'bike',gears:5,name:'Classic 350 Bullet',sub:'5-Speed | Dug-Dug Thump',baseMass:195,idleRpm:950,maxRpm:5800,wheelR:.30,finalDrive:3.7,ratios:{'-1':-3.0,'0':0,'1':3.5,'2':2.25,'3':1.6,'4':1.2,'5':.95},torque:1.95,sound:'bullet',horn:'bike_horn',color:'#1e293b',color2:'#cbd5e1'},
    {id:'cessna172',cat:'plane',gears:1,name:'Cessna 172 Skyhawk',sub:'Propeller Trainer | Short Takeoff',baseMass:1100,idleRpm:700,maxRpm:2700,wheelR:.26,finalDrive:1,ratios:{'0':0},torque:1,sound:'prop_light',horn:'air_dual',color:'#f8fafc',color2:'#dc2626',planeType:'prop',stallMs:22,takeoffMs:28,maxMs:74,thrustAccel:16,liftPower:1.25},
    {id:'airbus320',cat:'plane',gears:1,name:'Airbus A320 Airliner',sub:'Twin-Jet Commercial | Cruise',baseMass:62000,idleRpm:2200,maxRpm:10000,wheelR:.48,finalDrive:1,ratios:{'0':0},torque:1,sound:'jet_liner',horn:'air_deep',color:'#f8fafc',color2:'#0284c7',planeType:'jet',stallMs:44,takeoffMs:54,maxMs:165,thrustAccel:24,liftPower:1.08},
    {id:'su30_jet',cat:'plane',gears:1,name:'Sukhoi Su-30 Fighter',sub:'Supersonic Afterburner Jet',baseMass:24000,idleRpm:3200,maxRpm:14000,wheelR:.38,finalDrive:1,ratios:{'0':0},torque:1,sound:'jet_fighter',horn:'air_deep',color:'#64748b',color2:'#f97316',planeType:'fighter',stallMs:46,takeoffMs:56,maxMs:260,thrustAccel:38,liftPower:1.35},
    {id:'c130_cargo',cat:'plane',gears:1,name:'C-130 Hercules Cargo',sub:'4-Prop Heavy Transport',baseMass:54000,idleRpm:1100,maxRpm:4500,wheelR:.46,finalDrive:1,ratios:{'0':0},torque:1,sound:'prop_heavy',horn:'air_deep',color:'#4d7c0f',color2:'#1e293b',planeType:'cargo',stallMs:34,takeoffMs:42,maxMs:125,thrustAccel:20,liftPower:1.18}
  ];

  const EP={
    indian_art:[22,58,1.5,.95,1.45,92,155,340,2.9,17,'sawtooth',.006,.012,.012],eicher_cage:[24,60,1.5,.82,1.55,82,170,350,2.6,15,'sawtooth',.007,.009,.01],
    leyland_tipper:[17,50,1.5,1.12,1.35,102,132,290,2.7,18,'sawtooth',.012,.01,.014],red_container:[20,56,1.5,.92,1.45,78,160,325,2.3,13,'sawtooth',.01,.005,.011],
    semi_usa:[15,48,1.5,1.22,1.25,112,122,280,3.0,19,'sawtooth',.014,.006,.015],semi_euro_wb:[18,52,1.5,.96,1.4,68,155,315,2.2,12,'sawtooth',.013,.003,.012],
    semi_euro_blue:[19,54,1.5,.94,1.42,64,162,320,2.1,11,'sawtooth',.013,.003,.012],scorpio:[24,84,1.5,.78,1.5,72,198,390,2.3,14,'sawtooth',.008,.003,.004],
    landcruiser:[22,80,1.5,.86,1.55,64,182,370,2.1,13,'sawtooth',.009,.002,.004],prado_gold:[23,82,1.5,.82,1.52,60,188,375,2.1,12,'sawtooth',.008,.002,.004],
    yellow_gt:[38,215,1.5,.72,2.0,54,360,1050,2.8,17,'sawtooth',.003,0,.015],swift:[30,142,2.0,.48,1.8,18,270,660,1.8,9,'triangle',0,0,.004],
    city:[28,152,2.0,.50,2.0,14,255,710,1.7,8,'triangle',0,0,.004],gold_coach:[17,46,1.5,1.02,1.35,68,145,290,2.2,12,'sawtooth',.012,.003,.01],
    white_volvo:[18,48,1.5,.96,1.38,62,150,300,2.1,11,'sawtooth',.013,.002,.01],blue_metro:[22,60,2.0,.65,1.6,36,200,350,1.8,8,'triangle',.003,.002,.008],
    green_mini:[24,64,1.5,.72,1.65,52,190,360,2.1,12,'sawtooth',.005,.004,.007],stbus:[19,54,1.5,.92,1.4,94,150,315,2.9,17,'sawtooth',.004,.014,.011],
    schoolbus:[21,58,1.5,.82,1.5,74,170,335,2.4,13,'sawtooth',.006,.008,.009],swaraj735:[15,40,1.5,1.10,.85,145,132,240,3.2,18,'sawtooth',0,.014,.01],
    nh3032:[16,44,1.5,1.02,.92,135,140,255,3.0,16,'sawtooth',0,.011,.01],johndeere:[18,48,1.5,1.06,1.18,110,150,275,2.7,15,'sawtooth',.007,.007,.011],
    nh_heavy:[19,50,1.5,1.00,1.22,104,155,285,2.6,14,'sawtooth',.008,.006,.011],blue_r1:[60,365,2.0,.55,0,0,540,1620,2.5,15,'sawtooth',0,0,.018],
    naked_blk:[52,310,2.0,.62,0,0,460,1380,2.6,16,'sawtooth',0,0,.014],cruiser:[21,72,1.5,1.12,.72,142,162,295,2.9,16,'sawtooth',0,.004,.004],
    splendor_red:[33,115,2.0,.48,.5,38,275,490,1.9,9,'triangle',0,.002,.004],splendor_blk:[34,118,2.0,.46,.5,35,280,500,1.9,9,'triangle',0,.002,.004],
    passion_red:[36,126,2.0,.48,.52,33,295,530,2.0,10,'triangle',0,.002,.005],bullet:[24,78,2.0,1.08,.54,158,176,310,3.1,17,'sawtooth',0,.005,.004],
    prop_light:[28,68,1.5,.95,1.6,115,210,410,2.2,12,'sawtooth',0,.004,.005],prop_heavy:[20,52,1.5,1.25,1.4,135,160,340,2.5,14,'sawtooth',.018,.006,.016],
    jet_liner:[45,120,2.0,.7,0,0,380,1200,1.6,6,'sine',.032,0,.026],jet_fighter:[55,175,2.0,.95,0,0,460,1550,2.1,14,'sawtooth',.042,0,.032]
  };
  const getProf=k=>{const a=EP[k]||EP.indian_art;return{base:a[0],span:a[1],harm:a[2],sub:a[3],lfoMul:a[4],lfoDepth:a[5],filtBase:a[6],filtSpan:a[7],q:a[8],dist:a[9],wave:a[10],turbo:a[11],rattle:a[12],whine:a[13]};};

  // === MISSIONS (68+) ===
  const mkM=arr=>arr.map(x=>({title:x[0],visual:x[1],cargo:x[2],dist:x[3],reward:x[4]}));
  const TRUCK_MISSIONS=mkM([
    ['Car Carrier: Showroom Cars -> City Mall','cars',20,1600,4500],['Tochan Rescue: Breakdown Car -> Garage','tochan',10,950,2900],
    ['Heavy Machine: Excavator -> Mountain Mine','machine',35,2200,6200],['Timber Logs: Forest Sawmill -> Depot','logs',25,1200,3600],
    ['Steel Pipes: Plant -> Desert Site','pipes',30,3100,6800],['Diesel Drums: Refinery -> Hill Camp','drums',20,1900,4800],
    ['Red Bricks: Kiln -> City Building','bricks',30,1500,4900],['River Sand: Quarry -> Flyover','sand',40,1400,5400],
    ['Tochan SUV: Stuck 4x4 Tow -> Service','tochan',15,2000,4900],['2 Luxury Cars -> Alpine Resort','cars',20,3600,7800],
    ['Bulldozer Machine -> Desert Quarry','machine',45,3200,8100],['Fruit Crates: Mandi -> City Market','crates',15,1400,3400],
    ['Bridge Girders -> Mountain Pass','pipes',40,2400,7000],['Pine Timber -> Snow Valley Mill','logs',30,3900,7600],
    ['Tochan Sedan -> Checkpost','tochan',10,800,2500],['Generator Machine -> Snow Station','machine',35,4200,8500],
    ['3 Export Cars -> City Port Yard','cars',25,2600,5900],['Chemical Drums -> Industrial Plant','drums',25,1750,4600],
    ['Cement Sacks -> Mountain Dam','crates',40,2300,6500],['Crushed Gravel -> Metro Line','sand',45,2800,6900],
    ['Tractor Machine -> Village Farm','machine',20,1100,3700],['Tochan Sports Car -> Desert Track','tochan',10,3000,5600],
    ['Hardware Bricks -> Snow Outpost','bricks',35,4100,7900],['Mega 50T Overload Haul -> Terminal','crates',50,4800,10500]
  ]);
  const TRACTOR_MISSIONS=mkM([
    ['Wheat Sacks (Gehu): Khet -> Mandi','wheat',10,750,2200],['Sugarcane (Ganna) -> Sugar Mill','sugarcane',15,1400,3600],
    ['Green Fodder (Chara) -> Dairy','fodder',5,600,1700],['Red Bricks (Eent) -> House Site','bricks',15,950,2600],
    ['River Sand (Reti) -> Farm Canal','sand',20,1150,3200],['Fertilizer (Khad) -> Farm Depot','wheat',10,850,2300],
    ['Tall Sugarcane -> Highway Market','sugarcane',20,1800,4200],['Timber Logs -> Forest Saw Yard','logs',15,700,2100],
    ['Stone Gitti -> Hill Road Repair','sand',25,1950,4700],['Mustard Sacks -> City Oil Mill','wheat',15,2200,4100],
    ['Fodder & Straw -> Desert Camp','fodder',10,2700,4300],['Brick Trolley -> Hill Checkpost','bricks',20,2100,4800],
    ['Potato Sacks -> Cold Storage','wheat',15,1650,3600],['Heavy Wood & Stone -> Snow Camp','logs',25,3600,6000]
  ]);
  const BIKE_MISSIONS=[
    'Hot Biryani -> Farm Dhaba|680|950','Express Pizza -> City Mall|1450|1550','Medicine Kit -> Hill Clinic|1800|2400',
    'Grocery Bag -> Village Ghar|520|850','Courier Parcel -> Desert Camp|2800|2900','Coffee & Snacks -> Snow Point|3600|3500',
    'Office Tiffin -> Industrial Area|1350|1450','Birthday Cake -> City Residency|1600|1700','Bike Parts -> Highway Garage|920|1150',
    'Documents -> Forest Office|460|800','Midnight Meal -> Hill Hotel|2100|2600','Express Parcel -> Long Highway|4200|4100'
  ].map(s=>{const p=s.split('|');return{title:p[0],visual:'bag',dist:+p[1],reward:+p[2]};});
  const PLANE_MISSIONS=[
    ['Takeoff & Land -> Jaipur Airport',4950,6500],['Domestic Flight -> Mumbai Hub',9750,11500],
    ['High-Altitude -> Leh Airfield',14550,16500],['Cargo Airlift -> Desert Airbase',19350,21000],
    ['VIP Charter -> Alpine Runway',24150,25500],['Heavy Supply -> Eastern Terminal',28950,30000],
    ['Fighter Patrol -> Border Station',33750,35000],['Mega Trans-Highway Flight',38550,42000]
  ].map(x=>({title:x[0],dist:x[1],reward:x[2]}));

  // === ENDLESS NON-LOOPING TERRAIN & AIRPORTS ===
  const BIOME_DEFS=[
    {id:'forest',name:'Forest',skyTop:'#38bdf8',skyBot:'#d9f99d',grip:1},{id:'farms',name:'Farms',skyTop:'#60a5fa',skyBot:'#fef9c3',grip:1},
    {id:'mountain',name:'Mountain',skyTop:'#0284c7',skyBot:'#cbd5e1',grip:.95},{id:'city',name:'City',skyTop:'#93c5fd',skyBot:'#e0f2fe',grip:1.02},
    {id:'desert',name:'Desert',skyTop:'#f59e0b',skyBot:'#fef3c7',grip:.88},{id:'snow',name:'Snow',skyTop:'#94a3b8',skyBot:'#f1f5f9',grip:.72}
  ];
  const hashNum=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
  const smoothRamp=t=>{t=clamp(t,0,1);return .5*(1-Math.cos(Math.PI*t));};
  const AIRPORT_INTERVAL=4800,RUNWAY_LEN=1100;

  function isAirportZone(d,forPlane){
    if(d<0)return false;
    if(forPlane&&d<=RUNWAY_LEN)return{start:0,end:RUNWAY_LEN,idx:0};
    const k=Math.floor((d+400)/AIRPORT_INTERVAL);
    if(k>=1){const s=k*AIRPORT_INTERVAL-400,e=s+RUNWAY_LEN;if(d>=s&&d<=e)return{start:s,end:e,idx:k};}
    return false;
  }
  function getBiomeInfo(d){
    if(d<0)return BIOME_DEFS[0];
    const seg=Math.floor(d/850);if(seg<6)return BIOME_DEFS[seg];
    const p=Math.floor(hashNum(seg-1+19)*6),r=Math.floor(hashNum(seg+19)*6);
    return BIOME_DEFS[r===p?(r+1+Math.floor(hashNum(seg*3)*4))%6:r];
  }
  function getMacroHeight(d){
    if(d<90)return 0;
    const isP=(typeof currentVeh!=='undefined'&&currentVeh&&currentVeh.cat==='plane');
    if(isAirportZone(d,isP))return 0;
    const segLen=450,idx=Math.floor(d/segLen),t=(d-idx*segLen)/segLen,pk=.32+hashNum(idx*13.1)*.36,amp=3.5+hashNum(idx*7.3)*12.5;
    let h=idx===0?4.2*smoothRamp(clamp((d-140)/130,0,1))*(1-smoothRamp(clamp((d-310)/130,0,1))):(t<pk?amp*smoothRamp(t/pk):amp*(1-smoothRamp((t-pk)/(1-pk))));
    const kN=Math.round(d/AIRPORT_INTERVAL);
    if(kN>=1){const aS=kN*AIRPORT_INTERVAL-400,aE=aS+RUNWAY_LEN;if(d>aS-180&&d<aS)h*=smoothRamp((aS-d)/180);else if(d>aE&&d<aE+180)h*=smoothRamp((d-aE)/180);}
    return h;
  }
  const getBreakerAtSeg=s=>s*480+180+Math.floor(hashNum(s*29.7)*180);
  function getBumpHeight(d){
    if(d<120)return 0;
    const isP=(typeof currentVeh!=='undefined'&&currentVeh&&currentVeh.cat==='plane');
    if(isP||isAirportZone(d,false))return 0;
    const sIdx=Math.floor(d/480);
    for(let i=Math.max(0,sIdx-1);i<=sIdx+1;i++){const dt=d-getBreakerAtSeg(i);if(dt>=-1.8&&dt<=1.8)return .11*(1+Math.cos(Math.PI*(dt/1.8)));}
    return 0;
  }
  const getRoadHeight=d=>getMacroHeight(d)+getBumpHeight(d),getRoadSlope=d=>getMacroHeight(d+.5)-getMacroHeight(d-.5);
  const getPumpPos=idx=>450+idx*1650+Math.floor(hashNum(idx*41.3)*280);

  const STOP_NAMES=['Forest Gate Stand','Village Chowk','Farm Mandi Stop','Ghat Base Stand','Mountain Summit Stop','City Bypass Stand','Central Terminal','Desert Oasis Stop','Alpine Checkpost','Snow Valley Stand','Highway Dhaba Stop','Bridge Stand'];
  const busStopCache=new Map();
  function getBusStopAtIndex(idx){
    if(busStopCache.has(idx))return busStopCache.get(idx);
    const m=180+idx*360+Math.floor(hashNum(idx*17.9)*110),cols=['#ef4444','#3b82f6','#eab308','#22c55e','#a855f7','#f97316','#ec4899'];
    const cnt=2+Math.floor(hashNum(idx*93.1+Math.random()*.01)*7); // 2 to 8 random passengers
    const waiting=Array.from({length:cnt},(_,i)=>({shirt:cols[(idx+i+Math.floor(hashNum(idx*5+i)*6))%cols.length],hops:1+((idx+i)%4),ratePerM:.09+((i*3+idx)%7)*.025}));
    const st={idx,m,name:STOP_NAMES[idx%STOP_NAMES.length]+(idx>=STOP_NAMES.length?` #${Math.floor(idx/STOP_NAMES.length)+1}`:''),waiting};
    busStopCache.set(idx,st);return st;
  }

  // === STATE ===
  let currentVeh=VEHICLES[0],activeCat='truck',trailerType='none',cargoTons=0,driveMode='4x2',weatherMode='day',playMode='free';
  let controlPanelMode='simple',truckRange='lo',parkBrake=false,cruiseOn=false,cruiseTargetSpd=0,manualJake=false,beamLevel=1,hazardOn=false,sportTune=false,wiperOn=false,wiperPhase=0;
  let playerCash=0,playerFuel=100,activeMission=null,selectedMissionIdx={truck:0,tractor:0,bike:0,plane:0};
  let busPassengers=[],lastServicedStopIdx=-1,camPanX=0,camZoomVal=.86,smoothCamH=0;
  let planeState={altitude:0,vSpeed:0,pitchDeg:0,pitchInput:0,throttle:0,gearDown:true,flapsDeg:0,spoilerOn:false,afterburner:false,autoPilot:false,apAlt:0,airBrakeInput:0,stallWarnCd:0};
  function initBusStops(){busStopCache.clear();busPassengers=[];lastServicedStopIdx=-1;for(let i=0;i<6;i++)getBusStopAtIndex(i);}
  initBusStops();

  // === MULTI-LAYER WEB AUDIO ===
  let audioCtx=null,mainOsc,subOsc,harmOsc,harm2Osc,lfoOsc,lfoGain,turboOsc,turboGain,whineOsc,whineGain,jakeOsc,jakeGain,lugLfo,lugGain;
  let engFilter,intakeFilter,shaper,masterGain,subGain,harmGain,harm2Gain,screechGain,windGain,windFilter,rattleGain,jetGain,jetFilter,noiseBuffer;
  let soundEnabled=true,hornNodes=null,hornPointerId=null,starterTimerId=null,starterSession=0,wasBrakingHard=false,lastGasForFx=0;
  let fxCooldown={bov:0,pop:0,squeal:0,bumpF:0,bumpR:0};

  function makeDistortionCurve(a=14){const n=256,c=new Float32Array(n);for(let i=0;i<n;i++)c[i]=Math.tanh(((i*2)/n-1)*(1+a*.13));return c;}
  function initAudio(){
    if(audioCtx){if(audioCtx.state==='suspended')audioCtx.resume();return;}
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
    audioCtx=new AC();const bSz=audioCtx.sampleRate*2;noiseBuffer=audioCtx.createBuffer(1,bSz,audioCtx.sampleRate);
    const ch=noiseBuffer.getChannelData(0);for(let i=0;i<bSz;i++)ch[i]=Math.random()*2-1;
    const mkO=t=>{const o=audioCtx.createOscillator();o.type=t;return o;},mkG=v=>{const g=audioCtx.createGain();g.gain.value=v;return g;};
    mainOsc=mkO('sawtooth');subOsc=mkO('sine');harmOsc=mkO('triangle');harm2Osc=mkO('sawtooth');
    lfoOsc=mkO('sine');lugLfo=mkO('triangle');turboOsc=mkO('sine');whineOsc=mkO('triangle');jakeOsc=mkO('sawtooth');
    lfoGain=mkG(0);lugGain=mkG(0);turboGain=mkG(0);whineGain=mkG(0);jakeGain=mkG(0);masterGain=mkG(0);subGain=mkG(.85);harmGain=mkG(.42);harm2Gain=mkG(.18);
    engFilter=audioCtx.createBiquadFilter();engFilter.type='lowpass';engFilter.frequency.value=240;engFilter.Q.value=2.4;
    intakeFilter=audioCtx.createBiquadFilter();intakeFilter.type='peaking';intakeFilter.frequency.value=420;intakeFilter.Q.value=1.4;intakeFilter.gain.value=3.5;
    shaper=audioCtx.createWaveShaper();shaper.curve=makeDistortionCurve(14);shaper.oversample='2x';
    lfoOsc.connect(lfoGain);lfoGain.connect(engFilter.frequency);lugLfo.connect(lugGain);lugGain.connect(masterGain.gain);
    mainOsc.connect(shaper);harmOsc.connect(harmGain);harmGain.connect(shaper);harm2Osc.connect(harm2Gain);harm2Gain.connect(shaper);
    shaper.connect(engFilter);subOsc.connect(subGain);subGain.connect(engFilter);engFilter.connect(intakeFilter);intakeFilter.connect(masterGain);
    masterGain.connect(audioCtx.destination);turboOsc.connect(turboGain);turboGain.connect(audioCtx.destination);whineOsc.connect(whineGain);whineGain.connect(audioCtx.destination);
    const jF=audioCtx.createBiquadFilter();jF.type='lowpass';jF.frequency.value=210;jakeOsc.connect(jF);jF.connect(jakeGain);jakeGain.connect(audioCtx.destination);
    const mkN=(tp,fr,q,gv)=>{const s=audioCtx.createBufferSource();s.buffer=noiseBuffer;s.loop=true;const f=audioCtx.createBiquadFilter();f.type=tp;f.frequency.value=fr;f.Q.value=q;const g=mkG(gv);s.connect(f);f.connect(g);g.connect(audioCtx.destination);s.start();return[f,g];};
    [,screechGain]=mkN('bandpass',1180,5.5,0);[windFilter,windGain]=mkN('bandpass',340,.9,0);[,rattleGain]=mkN('bandpass',680,2,0);[jetFilter,jetGain]=mkN('lowpass',480,1.2,0);
    [mainOsc,subOsc,harmOsc,harm2Osc,lfoOsc,lugLfo,turboOsc,whineOsc,jakeOsc].forEach(o=>o.start());
    applyVehicleAudioShape();
  }
  function applyVehicleAudioShape(){if(!audioCtx||!shaper)return;const p=getProf(currentVeh.sound);shaper.curve=makeDistortionCurve(p.dist);mainOsc.type=p.wave;engFilter.Q.value=p.q;}
  function oneShotNoise(dur,freq,type,q,vol,freqEnd){
    if(!audioCtx||!soundEnabled||!noiseBuffer)return;
    const t=audioCtx.currentTime,s=audioCtx.createBufferSource();s.buffer=noiseBuffer;
    const f=audioCtx.createBiquadFilter();f.type=type;f.frequency.setValueAtTime(freq,t);if(freqEnd)f.frequency.exponentialRampToValueAtTime(freqEnd,t+dur);if(q)f.Q.value=q;
    const g=audioCtx.createGain();g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);
    s.connect(f);f.connect(g);g.connect(audioCtx.destination);s.start(t);s.stop(t+dur+.02);
  }
  function playStarterCrankSound(veh,onDone){
    clearTimeout(starterTimerId);const myS=++starterSession;
    if(!audioCtx||!soundEnabled){starterTimerId=setTimeout(()=>{if(myS===starterSession)onDone();},280);return;}
    const t=audioCtx.currentTime;let pul=3,itv=.095,pit=120,fc=420,cb=false;
    if(veh.cat==='plane'){pul=veh.planeType==='jet'||veh.planeType==='fighter'?2:4;itv=.15;pit=veh.planeType==='prop'||veh.planeType==='cargo'?95:240;fc=600;cb=true;}
    else if(veh.cat==='truck'||veh.cat==='bus'){pul=4;itv=.145;pit=veh.id.startsWith('semi_')?72:84;fc=340;cb=true;}
    else if(veh.cat==='tractor'){pul=5;itv=.165;pit=68;fc=300;cb=true;}
    else if(veh.id==='bullet'||veh.id==='cruiser'){pul=3;itv=.12;pit=95;fc=380;cb=true;}
    else if(veh.cat==='bike'){pul=3;itv=.068;pit=195;fc=650;}else{pul=3;itv=.08;pit=140;fc=520;}
    for(let i=0;i<pul;i++){
      const o=audioCtx.createOscillator(),g=audioCtx.createGain(),lp=audioCtx.createBiquadFilter();
      o.type=veh.cat==='car'?'triangle':'sawtooth';o.frequency.setValueAtTime(pit,t+i*itv);o.frequency.linearRampToValueAtTime(pit*.72,t+i*itv+itv*.72);
      lp.type='lowpass';lp.frequency.value=fc;g.gain.setValueAtTime(.001,t+i*itv);g.gain.linearRampToValueAtTime(.08,t+i*itv+.02);g.gain.exponentialRampToValueAtTime(.001,t+i*itv+itv*.88);
      o.connect(lp);lp.connect(g);g.connect(audioCtx.destination);o.start(t+i*itv);o.stop(t+i*itv+itv*.92);
    }
    if(cb)setTimeout(()=>oneShotNoise(.28,350,'lowpass',1,.09),((pul-.3)*itv)*1000);
    starterTimerId=setTimeout(()=>{if(myS===starterSession)onDone();},pul*itv*1000);
  }
  const playTone=(tp,f1,f2,dur,vol)=>{if(!audioCtx||!soundEnabled)return;const t=audioCtx.currentTime,o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=tp;o.frequency.setValueAtTime(f1,t);if(f2!==f1)o.frequency.exponentialRampToValueAtTime(f2,t+dur);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g);g.connect(audioCtx.destination);o.start(t);o.stop(t+dur+.02);};
  const playGearShiftClunk=c=>{const h=c==='truck'||c==='bus'||c==='tractor';playTone('triangle',h?155:290,h?58:110,h?.08:.045,h?.11:.06);};
  const playGrindSound=()=>{playTone('sawtooth',88,88,.17,.08);playTone('square',123,123,.17,.06);};
  const playStallCoughSound=()=>{playTone('sawtooth',52,22,.085,.09);setTimeout(()=>playTone('sawtooth',38,20,.085,.08),90);};
  const playAirBrakeHiss=()=>{if(currentVeh.cat==='truck'||currentVeh.cat==='bus')oneShotNoise(.25,2650,'bandpass',1.4,.065);};
  const playTurboBlowOff=()=>oneShotNoise(.22,2900,'bandpass',4,.048,1100);
  const playExhaustPop=()=>{oneShotNoise(.07,520,'lowpass',1,.09);setTimeout(()=>oneShotNoise(.07,480,'lowpass',1,.07),85);};
  const playSuspensionThud=i=>playTone('sine',105,30,.17,clamp(.06+i*.14,.04,.22));
  const playBrakeSqueal=()=>playTone('sine',2150+Math.random()*220,2150,.16,.015);
  const playStallBeep=()=>playTone('square',880,880,.14,.045);
  const playGearServo=()=>oneShotNoise(.38,420,'bandpass',3,.045,220);
  const playBlastSound=()=>oneShotNoise(.85,1100,'lowpass',1,.32,70);
  const playSuccessChime=()=>{[523.25,659.25,783.99].forEach((f,i)=>setTimeout(()=>playTone('triangle',f,f,.25,.06),i*90));};

  function updateAudio(dt,rpm,gas,running,loadRatio,climbStrain,slipAmt,speedMs,jakeActive,lugging){
    if(!audioCtx||!soundEnabled){
      [masterGain,turboGain,whineGain,screechGain,windGain,jakeGain,rattleGain,lugGain,jetGain].forEach(g=>{if(g&&audioCtx)g.gain.setTargetAtTime(0,audioCtx.currentTime,.04);});
      return;
    }
    const t=audioCtx.currentTime;
    Object.keys(fxCooldown).forEach(k=>{if(fxCooldown[k]>0)fxCooldown[k]=Math.max(0,fxCooldown[k]-dt);});
    screechGain.gain.setTargetAtTime(slipAmt>.1?clamp(slipAmt*.09,0,.11):0,t,.03);
    const absS=Math.abs(speedMs);
    windFilter.frequency.setTargetAtTime(240+absS*20,t,.08);windGain.gain.setTargetAtTime(absS>4?clamp((absS-4)/55,0,1)*.048:0,t,.08);
    jakeOsc.frequency.setTargetAtTime(28+(rpm/currentVeh.maxRpm)*18,t,.04);jakeGain.gain.setTargetAtTime(jakeActive&&running?.058:0,t,.04);
    if(!running||rpm<50){[masterGain,turboGain,whineGain,rattleGain,lugGain,jetGain].forEach(g=>g.gain.setTargetAtTime(0,t,.05));return;}
    const p=getProf(currentVeh.sound),nR=clamp(rpm/currentVeh.maxRpm,0,1),sportBonus=sportTune&&currentVeh.cat!=='plane'?1.12:1;
    const str=clamp(loadRatio*.65+climbStrain*.75,0,1.35),freq=(p.base+nR*p.span)*(1-str*(gas>.15?.15:.05))*sportBonus;
    const filt=clamp((p.filtBase+gas*p.filtSpan+nR*p.filtSpan*.78)*(1-str*.12)+str*gas*145,60,4400);
    const lfoF=p.lfoMul>0?Math.max(4,(rpm/60)*p.lfoMul):10,safeLfo=Math.min(p.lfoDepth*(.7+gas*.65)*(1+str*.75),Math.max(0,filt-35));
    mainOsc.frequency.setTargetAtTime(freq,t,.025);subOsc.frequency.setTargetAtTime(freq*.5,t,.025);
    harmOsc.frequency.setTargetAtTime(freq*p.harm,t,.025);harm2Osc.frequency.setTargetAtTime(freq*2,t,.025);
    subGain.gain.setTargetAtTime(p.sub*(1+str*.55),t,.05);intakeFilter.frequency.setTargetAtTime(340+gas*620,t,.05);intakeFilter.gain.setTargetAtTime(2+gas*5,t,.05);
    engFilter.frequency.setTargetAtTime(filt,t,.035);lfoOsc.frequency.setTargetAtTime(lfoF,t,.035);lfoGain.gain.setTargetAtTime(safeLfo,t,.035);
    const revB=gameState.gear===-1?1.8:1;
    if(p.whine>0&&(absS>2||currentVeh.cat==='plane')){whineOsc.frequency.setTargetAtTime(320+nR*1850+absS*8,t,.05);whineGain.gain.setTargetAtTime(p.whine*revB*(.35+gas*.65)*(.3+nR*.7),t,.05);}
    else whineGain.gain.setTargetAtTime(0,t,.05);
    if(currentVeh.cat==='plane'&&(currentVeh.planeType==='jet'||currentVeh.planeType==='fighter')){const ab=planeState.afterburner?1.75:1;jetFilter.frequency.setTargetAtTime((360+gas*1400)*ab,t,.06);jetGain.gain.setTargetAtTime((.04+gas*.09)*ab,t,.05);}
    else jetGain.gain.setTargetAtTime(0,t,.05);
    if(p.turbo>0&&nR>.28&&gas>.2){turboOsc.frequency.setTargetAtTime(1280+nR*2200-str*160,t,.06);turboGain.gain.setTargetAtTime(p.turbo*gas*nR*(1+str*.6),t,.06);}else turboGain.gain.setTargetAtTime(0,t,.05);
    rattleGain.gain.setTargetAtTime(p.rattle*(.6+nR*.6+str*.4),t,.06);lugLfo.frequency.setTargetAtTime(11,t,.04);lugGain.gain.setTargetAtTime(lugging?.038:0,t,.04);
    if(lastGasForFx>.6&&gas<.15&&nR>.5&&currentVeh.cat!=='plane'){
      if(p.turbo>.005&&fxCooldown.bov<=0){playTurboBlowOff();fxCooldown.bov=.7;}
      else if((currentVeh.id==='yellow_gt'||currentVeh.id==='blue_r1'||currentVeh.id==='naked_blk'||sportTune)&&fxCooldown.pop<=0){playExhaustPop();fxCooldown.pop=.65;}
    }
    lastGasForFx=gas;masterGain.gain.setTargetAtTime(.05+gas*.048+nR*.028+str*gas*.024,t,.04);
  }

  function startHorn(){
    initAudio();if(!audioCtx||!soundEnabled||hornNodes)return;
    document.querySelectorAll('.btnHornBind').forEach(b=>b.classList.add('honking'));
    const ht=currentVeh.horn,m={air_indian:[293,369,440,'sawtooth',.075],air_deep:[220,277,0,'sawtooth',.085],air_dual:[311,392,0,'sawtooth',.08],car_beep:[440,554,0,'triangle',.065],car_dual:[392,493,0,'sawtooth',.07],tractor_horn:[320,328,0,'square',.055],bike_horn:[520,650,0,'triangle',.075]}[ht]||[330,415,0,'sawtooth',.08];
    const o1=audioCtx.createOscillator(),o2=audioCtx.createOscillator(),flt=audioCtx.createBiquadFilter(),g=audioCtx.createGain();
    o1.type=m[3];o2.type=m[3];o1.frequency.value=m[0];o2.frequency.value=m[1];flt.type='lowpass';flt.frequency.value=1450;
    g.gain.setValueAtTime(.001,audioCtx.currentTime);g.gain.linearRampToValueAtTime(m[4],audioCtx.currentTime+.03);
    o1.connect(flt);o2.connect(flt);let o3=null;if(m[2]>0){o3=audioCtx.createOscillator();o3.type=m[3];o3.frequency.value=m[2];o3.connect(flt);o3.start();}
    flt.connect(g);g.connect(audioCtx.destination);o1.start();o2.start();hornNodes={o1,o2,o3,g};
  }
  function stopHorn(){
    document.querySelectorAll('.btnHornBind').forEach(b=>b.classList.remove('honking'));hornPointerId=null;
    if(!hornNodes||!audioCtx)return;const{o1,o2,o3,g}=hornNodes;g.gain.setTargetAtTime(.0001,audioCtx.currentTime,.03);
    setTimeout(()=>{try{o1.stop();o2.stop();if(o3)o3.stop();}catch(e){}},80);hornNodes=null;
  }

  // === DOM & CANVAS ===
  const $=id=>document.getElementById(id);
  const canvas=$('gameCanvas'),ctx=canvas.getContext('2d'),speedoCanvas=$('speedoCanvas'),sCtx=speedoCanvas.getContext('2d');
  let gameState={engineRunning:false,starting:false,engineDamaged:false,rpm:0,gear:0,speed:0,distance:0,clutch:0,brake:0,gas:0,stallTimer:0,pitchAngle:0,prevClutchEngage:1,tireSlip:0,suspensionOffset:0,suspensionVel:0,verticalOffset:0,verticalVel:0,pitchVel:0,dynPitch:0,prevFrontBump:0,prevRearBump:0,camShake:0};
  let particles=[],weatherDrops=[],clouds=[],toastTimeout=null;
  for(let i=0;i<60;i++)weatherDrops.push({x:Math.random(),y:Math.random(),l:8+Math.random()*10,s:.8+Math.random()*.6});
  for(let i=0;i<24;i++)clouds.push({x:i*340+Math.random()*180,y:90+Math.random()*420,w:90+Math.random()*130});

  const elGear=$('gearDisplay'),elRpm=$('rpmVal'),elRpmBar=$('rpmBar'),elBiteCursor=$('biteCursor'),elSlope=$('slopeVal'),elBiome=$('biomeLabel');
  const elFuel=$('fuelVal'),elCash=$('cashVal'),elMeta=$('metaInfo'),elMinimapWrap=$('minimapWrap'),elMinimapProgress=$('minimapProgress');
  const elMissionText=$('missionText'),elMissionDist=$('missionDist'),elMapPlayer=$('mapPlayer'),elMapTarget=$('mapTarget'),elMapFuelNext=$('mapFuelNext'),elBusAlert=$('busStopAlert'),elToast=$('toast');
  const btnRepair=$('btnRepair'),btnRefuel=$('btnRefuel'),hGate=$('hGate'),hKnob=$('hKnob'),btnRange=$('btnRange');

  function showToast(m,tp='normal',dur=2200){elToast.textContent=m;elToast.className='toast show '+(tp!=='normal'?tp:'');clearTimeout(toastTimeout);toastTimeout=setTimeout(()=>elToast.classList.remove('show'),dur);}
  function resizeCanvas(){const par=canvas.parentElement;if(!par)return;const w=par.clientWidth||window.innerWidth,h=par.clientHeight||window.innerHeight;canvas.width=w*window.devicePixelRatio;canvas.height=h*window.devicePixelRatio;ctx.setTransform(window.devicePixelRatio,0,0,window.devicePixelRatio,0,0);}
  window.addEventListener('resize',updateAutoLandscape);updateAutoLandscape();

  // === LOADER & MODE ===
  const loaderScreen=$('loaderScreen'),loaderBar=$('loaderBar'),loaderPct=$('loaderPct'),modeChoiceRow=$('modeChoiceRow');
  let loadVal=0;
  const loadInt=setInterval(()=>{loadVal+=8+Math.random()*6;if(loadVal>=100){loadVal=100;clearInterval(loadInt);loaderPct.textContent='Select Game Mode';modeChoiceRow.style.display='flex';}else loaderPct.textContent=`Loading ${Math.floor(loadVal)}%`;loaderBar.style.width=loadVal+'%';},36);
  async function enterGameWithMode(m){initAudio();await tryNativeLandscape();setPlayMode(m);loaderScreen.classList.add('hidden');setTimeout(()=>{loaderScreen.style.display='none';updateAutoLandscape();},360);}
  $('btnStartFree').onclick=()=>enterGameWithMode('free');$('btnStartMission').onclick=()=>enterGameWithMode('mission');

  function applyControlPanelUI(){
    const isP=currentVeh.cat==='plane';document.body.classList.toggle('is-plane',isP);
    $('pedalPlaneBrake').style.display=isP?'flex':'none';$('pedalThrottle').style.display=isP?'flex':'none';
    $('cockpitPanel').classList.toggle('adv-theme',(!isP&&controlPanelMode==='advance')||isP);
    $('shifterBox').classList.toggle('adv-shifter',controlPanelMode==='advance');
    $('btnCtrlSimple').style.background=controlPanelMode==='simple'?'#0284c7':'#fff';$('btnCtrlSimple').style.color=controlPanelMode==='simple'?'#fff':'#0f172a';
    $('btnCtrlAdvance').style.background=controlPanelMode==='advance'?'#0284c7':'#fff';$('btnCtrlAdvance').style.color=controlPanelMode==='advance'?'#fff':'#0f172a';
    $('ctrlPanelDesc').textContent=controlPanelMode==='simple'?'Simple: Classic pedals, speedometer & H-gear shifter.':'Advance: Pro Cockpit with P-BRK, Cruise, Jake, Beam, Hazard, Sport Tune & Wipers.';
    updateRangeLabels();
  }
  $('btnCtrlSimple').onclick=()=>{controlPanelMode='simple';applyControlPanelUI();showToast('Simple Control Panel Active','normal',1300);};
  $('btnCtrlAdvance').onclick=()=>{controlPanelMode='advance';applyControlPanelUI();showToast('Advance Pro Cockpit Active!','success',1500);};

  // === MISSIONS & MAP VISIBILITY ===
  const getCategoryMissions=cat=>cat==='truck'?TRUCK_MISSIONS:(cat==='tractor'?TRACTOR_MISSIONS:(cat==='bike'?BIKE_MISSIONS:(cat==='plane'?PLANE_MISSIONS:[])));
  function setPlayMode(m){
    playMode=m;
    $('btnModeFree').style.background=m==='free'?'#0284c7':'#fff';$('btnModeFree').style.color=m==='free'?'#fff':'#0f172a';
    $('btnModeMission').style.background=m==='mission'?'#16a34a':'#fff';$('btnModeMission').style.color=m==='mission'?'#fff':'#0f172a';
    elMinimapWrap.style.display=m==='mission'?'flex':'none';elMissionDist.style.display=m==='mission'?'inline':'none';
    refreshMissionForVehicle();
  }
  function refreshMissionForVehicle(){
    elBusAlert.classList.remove('show');
    if(playMode==='free'){activeMission=null;elMissionText.textContent=currentVeh.cat==='plane'?'Free Flight — Endless Sky & Airports':'Free Ride — Endless Non-Looping Highway';$('modalMissionDesc').textContent='Free Ride: Endless highway with map hidden.';renderMissionList();return;}
    const cat=currentVeh.cat;
    if(cat==='car'){activeMission=null;elMinimapWrap.style.display='none';elMissionText.textContent='Cars: Free Cruising Only';elMissionDist.textContent='CAR';$('modalMissionDesc').textContent='Cars have no missions. Select Truck, Bus, Tractor, Bike, or Plane!';renderMissionList();return;}
    elMinimapWrap.style.display='flex';
    if(cat==='bus'){activeMission={type:'bus_loop',visual:'bus_pax',title:'Endless Bus Sawari Loop',startM:gameState.distance};elMissionText.textContent=`Endless Bus Route | Onboard: ${busPassengers.length} Sawari`;$('modalMissionDesc').textContent='Stop at Bus Stops along the endless highway! Random 2-8 passengers board each stop.';renderMissionList();return;}
    const list=getCategoryMissions(cat),idx=(selectedMissionIdx[cat]||0)%list.length,tpl=list[idx];
    let targetM=Math.max(gameState.distance+350,tpl.dist);
    if(cat==='plane'){const kA=Math.max(1,Math.ceil((gameState.distance+1200)/AIRPORT_INTERVAL));targetM=kA*AIRPORT_INTERVAL+150;}
    activeMission={type:cat==='plane'?'flight':'delivery',title:tpl.title,visual:tpl.visual||'crates',startM:gameState.distance,targetM,reward:tpl.reward,needsStop:(cat==='truck'||cat==='tractor'||cat==='plane'),waitTimer:0};
    if(tpl.cargo>0&&(cat==='truck'||cat==='tractor')){cargoTons=tpl.cargo;weightSlider.value=cargoTons;weightLabel.textContent=cargoTons+' Ton';}
    elMissionText.textContent=`M${idx+1}: ${tpl.title} (Rs ${tpl.reward})`;$('modalMissionDesc').textContent=`Active: ${tpl.title} — Reward: Rs ${tpl.reward}`;renderMissionList();
  }
  function renderMissionList(){
    const ml=$('missionList');ml.innerHTML='';if(playMode!=='mission'||currentVeh.cat==='car')return;
    if(currentVeh.cat==='bus'){for(let i=0;i<8;i++){const st=getBusStopAtIndex(i),d=document.createElement('div');d.className='m-item active';d.textContent=`Stop ${i+1}: ${st.name} (${st.m}m | ${st.waiting.length} Waiting)`;ml.appendChild(d);}return;}
    getCategoryMissions(currentVeh.cat).forEach((m,i)=>{const d=document.createElement('div');d.className='m-item'+(selectedMissionIdx[currentVeh.cat]===i?' active':'');d.textContent=`${i+1}. ${m.title} (Rs ${m.reward})`;d.onclick=()=>{selectedMissionIdx[currentVeh.cat]=i;refreshMissionForVehicle();showToast(`Mission #${i+1} selected!`,'success',1400);};ml.appendChild(d);});
  }
  $('btnModeFree').onclick=()=>{setPlayMode('free');showToast('Free Ride: Endless Road (Map Hidden)','normal',1500);};
  $('btnModeMission').onclick=()=>{setPlayMode('mission');showToast('Mission Mode Active (Map Enabled)','success',1500);};

  // === INPUTS: CAMERA, PEDALS, YOKE, SHIFTER ===
  const camPointers=new Map();let lastPinchDist=null,lastTapTime=0;
  canvas.addEventListener('pointerdown',e=>{initAudio();canvas.setPointerCapture(e.pointerId);const pt=toStageXY(e.clientX,e.clientY);camPointers.set(e.pointerId,pt);if(camPointers.size===1){const n=Date.now();if(n-lastTapTime<280){camPanX=0;camZoomVal=currentVeh.cat==='plane'?.72:.86;showToast('Camera reset','normal',900);}lastTapTime=n;}if(camPointers.size===2){const p=[...camPointers.values()];lastPinchDist=Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y);}});
  canvas.addEventListener('pointermove',e=>{if(!camPointers.has(e.pointerId))return;const pv=camPointers.get(e.pointerId),pt=toStageXY(e.clientX,e.clientY),dx=pt.x-pv.x;camPointers.set(e.pointerId,pt);if(camPointers.size===1)camPanX=clamp(camPanX+dx,-280,240);else if(camPointers.size===2){const p=[...camPointers.values()],d=Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y);if(lastPinchDist)camZoomVal=clamp(camZoomVal*(d/lastPinchDist),.38,1.35);lastPinchDist=d;}});
  const endCam=e=>{camPointers.delete(e.pointerId);if(camPointers.size<2)lastPinchDist=null;};
  canvas.addEventListener('pointerup',endCam);canvas.addEventListener('pointercancel',endCam);
  canvas.addEventListener('wheel',e=>{e.preventDefault();camZoomVal=clamp(camZoomVal-e.deltaY*.0008,.38,1.35);},{passive:false});

  const activeTouches=new Map(),keyState={};
  function setupPedal(el,fn){
    const setT=(cx,cy)=>{const r=getStageRect(el),pt=toStageXY(cx,cy);fn(clamp((r.bottom-pt.y)/r.height,0,1));};
    el.addEventListener('pointerdown',e=>{e.stopPropagation();e.preventDefault();initAudio();el.setPointerCapture(e.pointerId);activeTouches.set(e.pointerId,fn);setT(e.clientX,e.clientY);});
    el.addEventListener('pointermove',e=>{if(activeTouches.get(e.pointerId)===fn)setT(e.clientX,e.clientY);});
    const rel=e=>{if(activeTouches.get(e.pointerId)===fn){activeTouches.delete(e.pointerId);if(fn!==setThrottle)fn(0);}};
    el.addEventListener('pointerup',rel);el.addEventListener('pointercancel',rel);
  }
  const setClutch=v=>{gameState.clutch=v;},setBrake=v=>{gameState.brake=v;if(v>.05)cruiseOn=false;},setGas=v=>{gameState.gas=v;},setThrottle=v=>{planeState.throttle=v;},setPlaneBrake=v=>{planeState.airBrakeInput=v;};
  setupPedal($('pedalClutch'),setClutch);setupPedal($('pedalBrake'),setBrake);setupPedal($('pedalGas'),setGas);setupPedal($('pedalThrottle'),setThrottle);setupPedal($('pedalPlaneBrake'),setPlaneBrake);

  const btnUp=$('btnPitchUp'),btnDn=$('btnPitchDown');
  btnUp.addEventListener('pointerdown',e=>{e.stopPropagation();e.preventDefault();initAudio();planeState.pitchInput=1;btnUp.classList.add('held');});
  const rUp=()=>{if(planeState.pitchInput===1)planeState.pitchInput=0;btnUp.classList.remove('held');};btnUp.addEventListener('pointerup',rUp);btnUp.addEventListener('pointercancel',rUp);
  btnDn.addEventListener('pointerdown',e=>{e.stopPropagation();e.preventDefault();initAudio();planeState.pitchInput=-1;btnDn.classList.add('held');});
  const rDn=()=>{if(planeState.pitchInput===-1)planeState.pitchInput=0;btnDn.classList.remove('held');};btnDn.addEventListener('pointerup',rDn);btnDn.addEventListener('pointercancel',rDn);

  $('btnLandingGear').onclick=e=>{planeState.gearDown=!planeState.gearDown;playGearServo();e.target.textContent=planeState.gearDown?'GEAR:DN':'GEAR:UP';e.target.classList.toggle('active-green',planeState.gearDown);e.target.classList.toggle('active-amber',!planeState.gearDown);showToast(planeState.gearDown?'Landing Gear Extended':'Landing Gear Retracted','normal',1100);};
  $('btnFlaps').onclick=e=>{planeState.flapsDeg=planeState.flapsDeg===0?15:(planeState.flapsDeg===15?30:0);playGearServo();e.target.textContent=`FLAP:${planeState.flapsDeg}°`;e.target.classList.toggle('active-blue',planeState.flapsDeg>0);showToast(`Flaps ${planeState.flapsDeg}°`,'normal',1000);};
  $('btnSpoiler').onclick=e=>{planeState.spoilerOn=!planeState.spoilerOn;e.target.classList.toggle('active-red',planeState.spoilerOn);showToast(planeState.spoilerOn?'Airbrakes Deployed':'Airbrakes Retracted','normal',1000);};
  $('btnAfterburner').onclick=e=>{planeState.afterburner=!planeState.afterburner;e.target.classList.toggle('active-amber',planeState.afterburner);showToast(planeState.afterburner?'Boost / Afterburner ON!':'Boost OFF','normal',1000);};
  $('btnAutoPilot').onclick=e=>{if(planeState.altitude<5){showToast('Climb > 20ft to engage Autopilot','error',1200);return;}planeState.autoPilot=!planeState.autoPilot;planeState.apAlt=planeState.altitude;e.target.textContent=planeState.autoPilot?'AP:ON':'AP:OFF';e.target.classList.toggle('active-green',planeState.autoPilot);showToast(planeState.autoPilot?`Autopilot holding ${Math.round(planeState.apAlt*3.28)} ft`:'Autopilot OFF','normal',1200);};
  $('btnAutoLevel').onclick=()=>{planeState.pitchDeg=0;showToast('Pitch Leveled','normal',900);};

  $('btnParkBrake').onclick=e=>{parkBrake=!parkBrake;e.target.classList.toggle('active-red',parkBrake);playAirBrakeHiss();showToast(parkBrake?'Parking Brake LOCKED':'Parking Brake Released','normal',1100);};
  $('btnCruise').onclick=e=>{if(!gameState.engineRunning||Math.abs(gameState.speed)<5){showToast('Drive > 18 km/h for Cruise','error',1200);return;}cruiseOn=!cruiseOn;if(cruiseOn)cruiseTargetSpd=gameState.speed;e.target.classList.toggle('active-green',cruiseOn);showToast(cruiseOn?`Cruise: ${Math.round(cruiseTargetSpd*3.6)} km/h`:'Cruise OFF','normal',1100);};
  $('btnJake').onclick=e=>{manualJake=!manualJake;e.target.classList.toggle('active-amber',manualJake);showToast(manualJake?'Jake Engine Brake ON':'Jake OFF','normal',1000);};
  $('btnBeam').onclick=e=>{beamLevel=(beamLevel+1)%3;e.target.textContent=beamLevel===0?'BEAM:0':(beamLevel===1?'LOW':'HIGH');e.target.classList.toggle('active-blue',beamLevel>0);};
  $('btnHazard').onclick=e=>{hazardOn=!hazardOn;e.target.classList.toggle('active-amber',hazardOn);};
  $('btnTune').onclick=e=>{sportTune=!sportTune;e.target.textContent=sportTune?'SPORT+':'ECO';e.target.classList.toggle('active-red',sportTune);$('advTuneVal').textContent=sportTune?'SPORT':'ECO';showToast(sportTune?'Sport Tune: +15% Power & Pops!':'Eco Mode','normal',1100);};
  $('btnWiper').onclick=e=>{wiperOn=!wiperOn;e.target.classList.toggle('active-blue',wiperOn);};

  document.querySelectorAll('.btnHornBind').forEach(b=>{b.addEventListener('pointerdown',e=>{e.stopPropagation();e.preventDefault();try{b.setPointerCapture(e.pointerId);}catch(err){}hornPointerId=e.pointerId;startHorn();});const r=e=>{if(hornPointerId===null||e.pointerId===hornPointerId)stopHorn();};b.addEventListener('pointerup',r);b.addEventListener('pointercancel',r);b.addEventListener('lostpointercapture',stopHorn);});
  function clearAllInputs(){activeTouches.clear();Object.keys(keyState).forEach(k=>keyState[k]=false);camPointers.clear();lastPinchDist=null;shiftingTouchId=null;planeState.pitchInput=0;gameState.clutch=0;gameState.brake=0;gameState.gas=0;stopHorn();}
  window.addEventListener('blur',clearAllInputs);document.addEventListener('visibilitychange',()=>{if(document.hidden)clearAllInputs();});

  document.querySelectorAll('.btnDriveBind').forEach(b=>b.onclick=()=>{driveMode=driveMode==='4x2'?'4x4':'4x2';document.querySelectorAll('.btnDriveBind').forEach(x=>{x.textContent=driveMode;x.classList.toggle('is4x4',driveMode==='4x4');});vibrateSafe(10);showToast(driveMode==='4x4'?'4x4 Engaged':'4x2 Mode','normal',1200);});
  document.querySelectorAll('.btnWeatherBind').forEach(b=>b.onclick=()=>{weatherMode=weatherMode==='day'?'rain':(weatherMode==='rain'?'night':'day');const l=weatherMode==='day'?'Day':(weatherMode==='rain'?'Rain':'Night');document.querySelectorAll('.btnWeatherBind').forEach(x=>{x.textContent=l;x.classList.toggle('rain-on',weatherMode==='rain');x.classList.toggle('night-on',weatherMode==='night');});showToast(`Weather: ${l}`,'normal',1200);});
  document.querySelectorAll('.btnSoundBind').forEach(b=>b.onclick=()=>{initAudio();soundEnabled=!soundEnabled;document.querySelectorAll('.btnSoundBind').forEach(x=>x.textContent=soundEnabled?'Sound ON':'Sound OFF');});

  // === 10-GEAR TRUCK + 5-GEAR H-SHIFTER ===
  const SLOT_POS={'1':{x:20,y:18},'2':{x:20,y:82},'3':{x:50,y:18},'4':{x:50,y:82},'5':{x:80,y:18},'-1':{x:80,y:82},'0':{x:50,y:50}};
  let shiftingTouchId=null;
  function updateRangeLabels(){
    const is10=currentVeh.gears===10;btnRange.classList.toggle('show',is10);btnRange.textContent=truckRange==='lo'?'LO 1-5':'HI 6-10';btnRange.classList.toggle('hi',truckRange==='hi');
    $('shifterTitle').textContent=is10?'10-Gear (Clutch+Range)':'H-Gear (Clutch)';
    const off=(is10&&truckRange==='hi')?5:0;
    document.querySelectorAll('.h-gear-label').forEach(l=>{const s=Number(l.dataset.slot);l.textContent=(s>=1&&s<=5)?String(s+off):(s===0?'N':'R');});
    updateShifterVisuals(gameState.gear);
  }
  btnRange.onclick=()=>{
    if(currentVeh.gears!==10)return;truckRange=truckRange==='lo'?'hi':'lo';
    if(gameState.gear>=1&&gameState.gear<=10&&gameState.clutch>=.45){const sl=((gameState.gear-1)%5)+1;gameState.gear=truckRange==='hi'?sl+5:sl;playGearShiftClunk('truck');}
    updateRangeLabels();showToast(truckRange==='hi'?'High Range (Gears 6-10)':'Low Range (Gears 1-5)','normal',1100);
  };
  const gearToSlot=g=>g<=0?String(g):String(((g-1)%5)+1);
  function updateShifterVisuals(g,cx=null,cy=null){
    const sl=gearToSlot(g),p=SLOT_POS[sl]||SLOT_POS['0'],lbl=g===0?'N':(g===-1?'R':String(g));
    hKnob.style.left=(cx!==null?cx:p.x)+'%';hKnob.style.top=(cy!==null?cy:p.y)+'%';hKnob.textContent=lbl;
    document.querySelectorAll('.h-gear-label').forEach(l=>{const s=Number(l.dataset.slot);l.classList.toggle('active',(g===0&&s===0)||(g===-1&&s===-1)||(g>=1&&s===Number(sl)));});
    elGear.textContent=lbl;$('advGearVal').textContent=lbl;
  }
  function shiftGear(tg,cx=null,cy=null){
    initAudio();if(tg===gameState.gear){if(cx!==null)updateShifterVisuals(tg,cx,cy);return true;}
    if(tg!==0&&gameState.clutch<.45){playGrindSound();vibrateSafe(18);showToast('Hold Clutch to shift gear!','error',1300);return false;}
    if(tg>5)truckRange='hi';else if(tg>=1&&tg<=5&&currentVeh.gears===10)truckRange='lo';
    gameState.gear=tg;updateRangeLabels();if(cx!==null)updateShifterVisuals(tg,cx,cy);playGearShiftClunk(currentVeh.cat);vibrateSafe(10);return true;
  }
  function handleGatePointer(cx,cy){
    const r=getStageRect(hGate),pt=toStageXY(cx,cy),px=clamp(((pt.x-r.left)/r.width)*100,15,85),py=clamp(((pt.y-r.top)/r.height)*100,15,85);
    if(py>=32&&py<=68){shiftGear(0,px,50);return;}
    const baseS=px<35?(py<50?1:2):(px<65?(py<50?3:4):(py<50?5:-1)),tg=(baseS>=1&&currentVeh.gears===10&&truckRange==='hi')?baseS+5:baseS;
    if(!shiftGear(tg))shiftGear(0,px,50);
  }
  hGate.addEventListener('pointerdown',e=>{e.stopPropagation();e.preventDefault();initAudio();hGate.setPointerCapture(e.pointerId);shiftingTouchId=e.pointerId;handleGatePointer(e.clientX,e.clientY);});
  hGate.addEventListener('pointermove',e=>{if(shiftingTouchId===e.pointerId)handleGatePointer(e.clientX,e.clientY);});
  const endGate=e=>{if(shiftingTouchId===e.pointerId){shiftingTouchId=null;if(gameState.gear===0)updateShifterVisuals(0,50,50);}};
  hGate.addEventListener('pointerup',endGate);hGate.addEventListener('pointercancel',endGate);

  window.addEventListener('keydown',e=>{
    initAudio();const k=e.key.toLowerCase();keyState[k]=true;
    if(currentVeh.cat==='plane'){if(k==='g'&&!e.repeat)$('btnLandingGear').click();if(k==='f'&&!e.repeat)$('btnFlaps').click();if(k==='b'&&!e.repeat)$('btnSpoiler').click();}
    else{
      const off=(currentVeh.gears===10&&truckRange==='hi')?5:0;
      if(k>='1'&&k<='5')shiftGear(Number(k)+off);if(k>='6'&&k<='9'&&currentVeh.gears===10)shiftGear(Number(k));
      if(k==='q'&&currentVeh.gears===10)btnRange.click();if(k==='0'||k==='n')shiftGear(0,50,50);if(k==='r')shiftGear(-1);
    }
    if(k==='h'&&!e.repeat)startHorn();if(k==='enter'&&!e.repeat)toggleIgnition();
  });
  window.addEventListener('keyup',e=>{const k=e.key.toLowerCase();keyState[k]=false;if(k==='h')stopHorn();});

  function cancelStarter(){clearTimeout(starterTimerId);starterSession++;gameState.starting=false;}
  function toggleIgnition(){
    initAudio();if(gameState.engineDamaged){showToast('Damaged! Tap Repair','error',2000);return;}
    if(playerFuel<=0){showToast('Out of fuel! Tap Refuel','error',2000);return;}if(gameState.starting)return;
    if(gameState.engineRunning){cancelStarter();gameState.engineRunning=false;gameState.rpm=0;cruiseOn=false;showToast('Engine stopped','normal',1000);return;}
    if(currentVeh.cat!=='plane'&&gameState.gear!==0&&gameState.clutch<.45){showToast('Shift to Neutral or hold Clutch to start','error',1700);return;}
    gameState.starting=true;
    playStarterCrankSound(currentVeh,()=>{gameState.starting=false;gameState.engineRunning=true;gameState.rpm=Math.min(currentVeh.maxRpm*.9,currentVeh.idleRpm+380);gameState.stallTimer=0;showToast(currentVeh.cat==='plane'?'Aircraft Engine Running! Raise Throttle':'Engine started','success',1200);});
  }
  document.querySelectorAll('.btnStartBind').forEach(b=>b.addEventListener('click',toggleIgnition));
  btnRepair.onclick=()=>{initAudio();cancelStarter();gameState.engineDamaged=false;gameState.engineRunning=false;gameState.rpm=0;gameState.gear=0;planeState.altitude=0;planeState.vSpeed=0;planeState.pitchDeg=0;gameState.speed=0;updateRangeLabels();btnRepair.classList.remove('show');showToast('Repaired! Tap START','success',1800);};
  btnRefuel.onclick=()=>{initAudio();playerFuel=100;btnRefuel.classList.remove('show');showToast('Refueled to 100%!','success',1500);};

  function selectNewVehicle(v){
    cancelStarter();currentVeh=v;applyVehicleAudioShape();
    gameState.engineDamaged=false;gameState.engineRunning=false;gameState.rpm=0;gameState.speed=0;gameState.distance=v.cat==='plane'?60:0;gameState.stallTimer=0;
    gameState.pitchAngle=0;gameState.tireSlip=0;gameState.suspensionOffset=0;gameState.suspensionVel=0;gameState.verticalOffset=0;gameState.verticalVel=0;
    gameState.pitchVel=0;gameState.dynPitch=0;gameState.prevFrontBump=0;gameState.prevRearBump=0;gameState.camShake=0;
    truckRange='lo';parkBrake=false;cruiseOn=false;manualJake=false;
    planeState={altitude:0,vSpeed:0,pitchDeg:0,pitchInput:0,throttle:0,gearDown:true,flapsDeg:0,spoilerOn:false,afterburner:false,autoPilot:false,apAlt:0,airBrakeInput:0,stallWarnCd:0};
    $('btnLandingGear').textContent='GEAR:DN';$('btnFlaps').textContent='FLAP:0°';$('btnAutoPilot').textContent='AP:OFF';
    smoothCamH=0;playerFuel=100;particles=[];gameState.gear=0;btnRepair.classList.remove('show');btnRefuel.classList.remove('show');
    $('vehTitle').textContent=currentVeh.name;
    if(v.defaultTrailer){trailerType=v.defaultTrailer;document.querySelectorAll('.tr-btn').forEach(b=>b.classList.toggle('active',b.dataset.trailer===trailerType));camZoomVal=trailerType!=='none'?.68:.86;}
    else{trailerType='none';document.querySelectorAll('.tr-btn').forEach(b=>b.classList.toggle('active',b.dataset.trailer==='none'));camZoomVal=v.cat==='plane'?.72:.86;}
    if(v.cat==='bus')initBusStops();applyControlPanelUI();refreshMissionForVehicle();
  }

  // === GARAGE MODAL ===
  const modal=$('settingsModal'),vehGrid=$('vehGrid'),weightSlider=$('weightSlider'),weightLabel=$('weightLabel');
  function renderVehicles(){vehGrid.innerHTML='';VEHICLES.filter(v=>v.cat===activeCat).forEach(v=>{const c=document.createElement('div');c.className='veh-card'+(v.id===currentVeh.id?' active':'');c.innerHTML=`<div class="veh-name">${v.name}</div><div class="veh-sub">${v.sub}</div>`;c.onclick=()=>{selectNewVehicle(v);renderVehicles();updateTrailerAvailability();showToast(`${v.name} ready — Tap START`,'success',1700);};vehGrid.appendChild(c);});}
  function updateTrailerAvailability(){const ok=currentVeh.cat==='truck'||currentVeh.cat==='tractor';$('trailerNote').textContent=ok?'Attachable':'Only Trucks/Tractors';document.querySelectorAll('.tr-btn').forEach(b=>b.style.opacity=ok||b.dataset.trailer==='none'?'1':'.45');}
  document.querySelectorAll('.cat-tab').forEach(t=>{t.onclick=()=>{activeCat=t.dataset.cat;document.querySelectorAll('.cat-tab').forEach(x=>x.classList.toggle('active',x===t));renderVehicles();};});
  document.querySelectorAll('.tr-btn').forEach(b=>{b.onclick=()=>{if(b.dataset.trailer!=='none'&&currentVeh.cat!=='truck'&&currentVeh.cat!=='tractor'){showToast('Trailers only for Trucks & Tractors','error',1500);return;}trailerType=b.dataset.trailer;document.querySelectorAll('.tr-btn').forEach(x=>x.classList.toggle('active',x===b));if(trailerType!=='none'&&camZoomVal>.78)camZoomVal=.68;};});
  weightSlider.oninput=()=>{cargoTons=Number(weightSlider.value);weightLabel.textContent=cargoTons+' Ton';};
  document.querySelectorAll('.btnGarageBind').forEach(b=>b.onclick=()=>{renderVehicles();updateTrailerAvailability();renderMissionList();applyControlPanelUI();modal.classList.add('open');});
  $('btnCloseSettings').onclick=()=>modal.classList.remove('open');
  $('btnCamReset').onclick=()=>{camPanX=0;camZoomVal=currentVeh.cat==='plane'?.72:.86;};

  // === PHYSICS ===
  let lastTime=performance.now(),smokeTimer=0;
  function triggerEngineBlast(vx,ry){
    cancelStarter();gameState.engineDamaged=true;gameState.engineRunning=false;gameState.rpm=0;gameState.tireSlip=0;
    playBlastSound();vibrateSafe([40,30,60]);btnRepair.classList.add('show');showToast('Engine blown! Tap Repair','error',2600);
    for(let i=0;i<30;i++){const a=Math.random()*Math.PI*2,s=1.2+Math.random()*5.2;particles.push({x:vx+30,y:ry-26,vx:Math.cos(a)*s,vy:Math.sin(a)*s-2,r:8+Math.random()*14,alpha:.95,kind:i%2===0?'fire':'dark'});}
  }

  function stepPlane(dt,biome){
    if(keyState['w']||keyState['arrowup'])planeState.throttle=clamp(planeState.throttle+dt*.5,0,1);
    if(keyState['s']||keyState['arrowdown'])planeState.throttle=clamp(planeState.throttle-dt*.5,0,1);
    let pIn=planeState.pitchInput;if(keyState['arrowleft']||keyState['a'])pIn=1;if(keyState['arrowright']||keyState['d'])pIn=-1;
    if(pIn!==0&&planeState.autoPilot){planeState.autoPilot=false;$('btnAutoPilot').textContent='AP:OFF';$('btnAutoPilot').classList.remove('active-green');}
    const abM=planeState.afterburner?(currentVeh.planeType==='fighter'?1.55:1.25):1,flapL=1+(planeState.flapsDeg/30)*.38,flapD=1+(planeState.flapsDeg/30)*.35;
    if(gameState.engineRunning&&!gameState.engineDamaged){
      playerFuel=Math.max(0,playerFuel-dt*(.05+planeState.throttle*.22*(planeState.afterburner?1.7:1)));
      if(playerFuel<=0){gameState.engineRunning=false;gameState.rpm=0;btnRefuel.classList.add('show');showToast('Jet Fuel Empty! Tap Refuel','error',2400);}
      gameState.rpm=lerp(gameState.rpm,lerp(currentVeh.idleRpm,currentVeh.maxRpm,planeState.throttle*(planeState.afterburner?1:.94)),dt*3.5);
    }else gameState.rpm=lerp(gameState.rpm,0,dt*2.5);

    const thrust=(gameState.engineRunning&&!gameState.engineDamaged)?planeState.throttle*currentVeh.thrustAccel*abM:0;
    const drag=(.0022*flapD+(planeState.spoilerOn?.85:0)*.015+(planeState.gearDown?.18:0)*.005)*gameState.speed*Math.abs(gameState.speed)*.04+.035*gameState.speed;
    const onRunway=planeState.altitude<=.05,airZone=isAirportZone(gameState.distance,true),spdA=clamp(gameState.speed/currentVeh.takeoffMs,0,1.4);
    if(onRunway){if(pIn>0&&gameState.speed>currentVeh.stallMs*.85)planeState.pitchDeg=clamp(planeState.pitchDeg+pIn*22*dt*spdA,-2,18);else planeState.pitchDeg=lerp(planeState.pitchDeg,0,dt*4);}
    else if(planeState.autoPilot){const altErr=clamp((planeState.apAlt-planeState.altitude)*.4,-10,12);planeState.pitchDeg=lerp(planeState.pitchDeg,altErr,dt*2.5);}
    else{planeState.pitchDeg=clamp(planeState.pitchDeg+pIn*26*dt,-28,32);if(pIn===0)planeState.pitchDeg=lerp(planeState.pitchDeg,0,dt*.18);}

    const pRad=planeState.pitchDeg*Math.PI/180,liftR=(gameState.speed/currentVeh.takeoffMs)*flapL*currentVeh.liftPower*(1+planeState.pitchDeg*.055);
    if(onRunway){
      if(liftR>1.02&&planeState.pitchDeg>2.5){planeState.vSpeed=clamp((liftR-1)*6.5,1,12);planeState.altitude=.12;showToast('Airborne! Retract Gear (GEAR:UP)','success',1700);}
      else{planeState.vSpeed=0;planeState.altitude=0;}
    }else{
      const stallSpd=currentVeh.stallMs/(1+(planeState.flapsDeg/30)*.22);let targetV=gameState.speed*Math.sin(pRad)*.68;
      if(gameState.speed<stallSpd){targetV-=((stallSpd-gameState.speed)/stallSpd)*18;planeState.pitchDeg=lerp(planeState.pitchDeg,-14,dt*1.5);planeState.stallWarnCd-=dt;if(planeState.stallWarnCd<=0){playStallBeep();planeState.stallWarnCd=.42;showToast('STALL WARNING! Throttle Up & Nose Down','error',900);}}
      planeState.vSpeed=lerp(planeState.vSpeed,targetV,dt*2.4);planeState.altitude+=planeState.vSpeed*dt;
      const gH=getMacroHeight(gameState.distance);
      if(planeState.altitude<=gH){
        planeState.altitude=gH;const sink=Math.abs(planeState.vSpeed);
        if(!planeState.gearDown||!airZone||sink>10.5){cancelStarter();gameState.engineDamaged=true;gameState.engineRunning=false;gameState.rpm=0;gameState.speed*=.2;planeState.vSpeed=0;playBlastSound();btnRepair.classList.add('show');showToast(!airZone?'Off-Runway Crash! Land on Airport Runway':'Gear UP / Hard Crash! Tap Repair','error',2800);}
        else{planeState.vSpeed=0;planeState.pitchDeg=lerp(planeState.pitchDeg,0,.5);playSuspensionThud(clamp(sink/6,.4,1.2));playAirBrakeHiss();showToast('Smooth Touchdown! Apply Brakes','success',1800);}
      }
    }
    const wBrk=onRunway?planeState.airBrakeInput*18:planeState.airBrakeInput*4.5;
    gameState.speed=clamp(gameState.speed+(thrust-drag-Math.sin(pRad)*4.5)*dt,0,currentVeh.maxMs*abM);
    if(wBrk>0)gameState.speed=Math.max(0,gameState.speed-wBrk*dt);
    gameState.distance+=gameState.speed*Math.cos(pRad)*dt;
    if(onRunway&&airZone&&gameState.speed<2&&playerFuel<99.5){playerFuel=Math.min(100,playerFuel+dt*40);btnRefuel.classList.remove('show');}

    if(playMode==='mission'&&activeMission&&activeMission.type==='flight'){
      const rem=activeMission.targetM-gameState.distance,span=Math.max(1000,activeMission.targetM-activeMission.startM),prog=clamp((gameState.distance-activeMission.startM)/span,0,1);
      elMissionDist.textContent=rem>0?`${Math.round(rem)}m`:'AIRPORT';elMinimapProgress.style.width=(prog*100)+'%';elMapPlayer.style.left=(prog*100)+'%';elMapTarget.style.left='96%';elMapFuelNext.style.display='none';
      if(isAirportZone(gameState.distance,true)&&Math.abs(gameState.distance-activeMission.targetM)<520&&onRunway&&gameState.speed<2.5){
        playerCash+=activeMission.reward;playSuccessChime();vibrateSafe([20,30,20]);showToast(`Flight Mission Complete! +Rs ${activeMission.reward}`,'success',2600);
        selectedMissionIdx.plane=(selectedMissionIdx.plane+1)%PLANE_MISSIONS.length;refreshMissionForVehicle();
      }
    }
    smokeTimer+=dt*(1+planeState.throttle*8);
    if(smokeTimer>.08&&particles.length<90){smokeTimer=0;const par=canvas.parentElement;if(planeState.afterburner&&gameState.engineRunning)particles.push({x:par.clientWidth*.48-75,y:par.clientHeight*.55,vx:-4-Math.random()*3,vy:(Math.random()-.5)*.8,r:7+Math.random()*6,alpha:.85,kind:'fire'});}
    smoothCamH=lerp(smoothCamH,planeState.altitude*.65,clamp(dt*3.5,0,1));
    updateAudio(dt,gameState.rpm,planeState.throttle,gameState.engineRunning,0,0,0,gameState.speed,false,false);
    elRpm.textContent=Math.round(gameState.rpm)+' RPM';elRpmBar.style.width=clamp((gameState.rpm/currentVeh.maxRpm)*100,0,100)+'%';
    elGear.textContent=planeState.gearDown?'G-DN':'G-UP';elBiome.textContent=airZone?'Airport':biome.name;elFuel.textContent=`Fuel ${Math.round(playerFuel)}%`;elCash.textContent=`Rs ${playerCash}`;
    elMeta.textContent=`${Math.round(gameState.distance)}m | ${Math.round(planeState.altitude*3.28)}ft`;
    elSlope.textContent=planeState.altitude>.2?`ALT ${Math.round(planeState.altitude*3.28)}ft`:'Runway';elSlope.className='slope-pill '+(planeState.vSpeed>.5?'up':(planeState.vSpeed<-.5?'down':''));
    $('fillThrottle').style.height=(planeState.throttle*100)+'%';$('pctThrottle').textContent=Math.round(planeState.throttle*100)+'%';
    $('fillPlaneBrake').style.height=(planeState.airBrakeInput*100)+'%';$('pctPlaneBrake').textContent=Math.round(planeState.airBrakeInput*100)+'%';
    $('fAltVal').textContent=Math.round(planeState.altitude*3.28)+' ft';$('fSpdVal').textContent=Math.round(gameState.speed*1.94)+' kts';
    $('fVsiVal').textContent=Math.round(planeState.vSpeed*196)+' fpm';$('fPitchVal').textContent=Math.round(planeState.pitchDeg)+'°';
    document.querySelectorAll('.btnStartBind').forEach(b=>{b.textContent=gameState.engineDamaged?'DMG':(gameState.starting?'...':(gameState.engineRunning?'ON':'ENG'));b.className='c-btn btnStartBind '+(gameState.engineDamaged?'':(gameState.engineRunning?'start-on':'start-off'));});
  }

  function step(now){
    const dt=Math.min((now-lastTime)/1000,.033);lastTime=now;
    const biome=getBiomeInfo(gameState.distance);
    if(wiperOn)wiperPhase+=dt*4.2;
    if(currentVeh.cat==='plane'){stepPlane(dt,biome);drawSpeedometer();drawScene(dt,'none',0,biome);requestAnimationFrame(step);return;}

    const tc=[...activeTouches.values()].includes(setClutch),tb=[...activeTouches.values()].includes(setBrake),tg=[...activeTouches.values()].includes(setGas);
    if(!tc)gameState.clutch=(keyState['a']||keyState['shift'])?1:0;if(!tb)gameState.brake=(keyState['s']||keyState['arrowdown'])?1:0;if(!tg)gameState.gas=(keyState['w']||keyState['d']||keyState['arrowup'])?1:0;
    if(gameState.brake>.4)wasBrakingHard=true;else if(wasBrakingHard&&gameState.brake<.05){wasBrakingHard=false;playAirBrakeHiss();}

    let effGas=gameState.gas;if(cruiseOn&&gameState.engineRunning&&gameState.gear>=1&&gameState.clutch<.2&&gameState.speed<cruiseTargetSpd)effGas=Math.max(effGas,clamp((cruiseTargetSpd-gameState.speed)*.35,.2,.85));
    const effBrake=Math.max(gameState.brake,parkBrake?1:0);
    const clutchEngage=clamp((.80-gameState.clutch)/.52,0,1),clutchDropRate=(clutchEngage-gameState.prevClutchEngage)/Math.max(dt,.005);gameState.prevClutchEngage=clutchEngage;
    const ratio=currentVeh.ratios[String(gameState.gear)],isNeutral=gameState.gear===0,canTow=currentVeh.cat==='truck'||currentVeh.cat==='tractor',activeTrailer=canTow?trailerType:'none',activeCargo=canTow?cargoTons:0;
    const trMass=activeTrailer==='trolley'?2500:(activeTrailer==='container'?6000:0),totalMass=currentVeh.baseMass+trMass+activeCargo*1000,weightFactor=Math.pow(currentVeh.baseMass/totalMass,.52);
    const loadRatio=clamp((activeCargo/50)+(activeTrailer!=='none'?.25:0),0,1.2),is4x4=driveMode==='4x4',weatherGrip=weatherMode==='rain'?.85:1,surfaceGrip=biome.grip*weatherGrip*(is4x4?1.28:1);
    const macroSlope=getRoadSlope(gameState.distance),slopeAccel=-9.81*Math.sin(Math.atan(macroSlope)),climbStrain=clamp(Math.max(0,macroSlope)*6.5,0,1);
    smoothCamH=lerp(smoothCamH,getMacroHeight(gameState.distance),clamp(dt*4.5,0,1));

    const fAxM=(currentVeh.cat==='car'||currentVeh.cat==='bike')?2.4:3.6,rAxM=(currentVeh.cat==='car'||currentVeh.cat==='bike')?2.4:4.2;
    const fBump=getBumpHeight(gameState.distance+fAxM),rBump=getBumpHeight(gameState.distance-rAxM),absSpd=Math.abs(gameState.speed);
    if(fBump>.08&&gameState.prevFrontBump<=.08&&absSpd>1.8&&fxCooldown.bumpF<=0){
      if(absSpd<4){gameState.suspensionVel-=.45;gameState.pitchVel-=.08;}else{const l=clamp((absSpd-3)*.28,.4,4.8);gameState.verticalVel=Math.max(gameState.verticalVel,l);gameState.pitchVel-=clamp(l*.14,.08,.55);gameState.camShake=Math.max(gameState.camShake,clamp(absSpd*.38,2,9));playSuspensionThud(clamp(absSpd/16,.3,1.4));vibrateSafe(22);}
      fxCooldown.bumpF=.25;
    }
    if(rBump>.08&&gameState.prevRearBump<=.08&&absSpd>1.8&&fxCooldown.bumpR<=0){
      if(absSpd<4){gameState.suspensionVel-=.40;gameState.pitchVel+=.08;}else{const lR=clamp((absSpd-3)*.25,.35,4.4);gameState.verticalVel=Math.max(gameState.verticalVel,lR);gameState.pitchVel+=clamp(lR*.16,.08,.60);gameState.camShake=Math.max(gameState.camShake,clamp(absSpd*.42,2,10));playSuspensionThud(clamp(absSpd/15,.35,1.5));vibrateSafe(26);}
      fxCooldown.bumpR=.25;
    }
    gameState.prevFrontBump=fBump;gameState.prevRearBump=rBump;

    if(gameState.verticalOffset>0||gameState.verticalVel>0){
      gameState.verticalVel-=15.5*dt;gameState.verticalOffset+=gameState.verticalVel*dt;
      if(gameState.verticalOffset<=0){const imp=Math.abs(gameState.verticalVel);gameState.verticalOffset=0;gameState.verticalVel=0;gameState.suspensionVel-=clamp(imp*.75,.3,4);gameState.camShake=Math.max(gameState.camShake,clamp(imp*1.4,1.5,9));if(imp>1.2){playSuspensionThud(imp*.35);vibrateSafe(20);}}
    }
    const isAirborne=gameState.verticalOffset>.06;
    gameState.suspensionVel+=(-54*gameState.suspensionOffset-8.5*gameState.suspensionVel)*dt;gameState.suspensionOffset+=gameState.suspensionVel*dt;
    gameState.pitchVel+=(-42*gameState.dynPitch-7.5*gameState.pitchVel)*dt;gameState.dynPitch+=gameState.pitchVel*dt;
    gameState.camShake=Math.max(0,gameState.camShake-dt*18);

    let slipThisFrame=0,jakeActive=false,lugging=false;
    if(gameState.engineRunning){playerFuel=Math.max(0,playerFuel-dt*(.04+effGas*.18+loadRatio*.05));if(playerFuel<=0){gameState.engineRunning=false;gameState.rpm=0;btnRefuel.classList.add('show');showToast('Out of fuel! Tap Refuel','error',2400);}}

    const pIdx=Math.max(0,Math.round((gameState.distance-450)/1650));let nextPumpM=getPumpPos(pIdx);if(nextPumpM<gameState.distance-24)nextPumpM=getPumpPos(pIdx+1);
    for(let k=Math.max(0,pIdx-1);k<=pIdx+1;k++){if(Math.abs(gameState.distance-getPumpPos(k))<24&&Math.abs(gameState.speed)<1.5&&playerFuel<99.5){playerFuel=Math.min(100,playerFuel+dt*45);btnRefuel.classList.remove('show');}}

    if(playMode==='mission'&&currentVeh.cat==='bus'){
      const curS=Math.max(0,Math.floor((gameState.distance-180)/360));let bestStop=null,minDist=99999;
      for(let si=curS;si<=curS+3;si++){const st=getBusStopAtIndex(si),diff=st.m-gameState.distance;if(diff>=-20&&diff<minDist){minDist=diff;bestStop=st;}}
      if(bestStop){
        const dropC=busPassengers.filter(p=>p.destIdx<=bestStop.idx).length,wC=bestStop.waiting.length;
        if(minDist<=220){elBusAlert.classList.add('show');elBusAlert.textContent=minDist<=20?`STOP HERE: ${bestStop.name} (${dropC} Drop | ${wC} Board)`:`NEXT STOP: ${bestStop.name} in ${Math.round(minDist)}m (${wC} Sawari Waiting)`;}
        else elBusAlert.classList.remove('show');
        elMissionDist.textContent=`${Math.max(0,Math.round(minDist))}m`;const span=450,prog=clamp(1-(minDist/span),.05,.96);
        elMinimapProgress.style.width=(prog*100)+'%';elMapPlayer.style.left=(prog*100)+'%';elMapTarget.style.left='96%';
        elMapFuelNext.style.display=nextPumpM-gameState.distance<span?'flex':'none';
        if(nextPumpM-gameState.distance<span)elMapFuelNext.style.left=clamp(prog+((nextPumpM-gameState.distance)/span)*(1-prog),0,1)*100+'%';
        if(Math.abs(minDist)<=20&&Math.abs(gameState.speed)<1.2&&lastServicedStopIdx!==bestStop.idx){
          lastServicedStopIdx=bestStop.idx;let earned=0,dropped=0,rem=[];
          busPassengers.forEach(p=>{if(p.destIdx<=bestStop.idx){earned+=Math.round(18+Math.max(180,gameState.distance-p.boardedAt)*p.ratePerM);dropped++;}else rem.push(p);});
          busPassengers=rem;const brd=bestStop.waiting,bCnt=brd.length;
          brd.forEach(w=>busPassengers.push({boardedAt:gameState.distance,destIdx:bestStop.idx+w.hops,ratePerM:w.ratePerM,shirt:w.shirt}));
          bestStop.waiting=[];playerCash+=earned;playSuccessChime();vibrateSafe([15,20,15]);
          elMissionText.textContent=`Endless Bus Route | Onboard: ${busPassengers.length} Sawari`;
          showToast(`${bestStop.name}: ${dropped} Dropped (+Rs ${earned}) | ${bCnt} Sawari Boarded!`,'success',2900);
        }
      }
    }else{
      elBusAlert.classList.remove('show');
      if(playMode==='mission'&&activeMission&&activeMission.type==='delivery'){
        const rem=activeMission.targetM-gameState.distance,span=Math.max(300,activeMission.targetM-activeMission.startM),prog=clamp((gameState.distance-activeMission.startM)/span,0,1);
        elMissionDist.textContent=rem>0?`${Math.round(rem)}m`:'ARRIVED';elMinimapProgress.style.width=(prog*100)+'%';elMapPlayer.style.left=(prog*100)+'%';elMapTarget.style.left='96%';
        const fP=(nextPumpM-activeMission.startM)/span;elMapFuelNext.style.display=(fP>0&&fP<.95)?'flex':'none';elMapFuelNext.style.left=(fP*100)+'%';
        if(Math.abs(rem)<22){if(!activeMission.needsStop||Math.abs(gameState.speed)<1.3){activeMission.waitTimer+=dt;if(!activeMission.needsStop||activeMission.waitTimer>.7){playerCash+=activeMission.reward;playSuccessChime();vibrateSafe([15,25,20]);showToast(`Mission Complete! +Rs ${activeMission.reward}`,'success',2600);const cat=currentVeh.cat,list=getCategoryMissions(cat);selectedMissionIdx[cat]=((selectedMissionIdx[cat]||0)+1)%list.length;refreshMissionForVehicle();}}else showToast('Stop at the green Flag!','normal',1000);}
      }
    }

    if(gameState.engineRunning&&!gameState.engineDamaged){
      const tuneM=sportTune?1.15:1,rpmNorm=clamp((gameState.rpm-currentVeh.idleRpm)/(currentVeh.maxRpm-currentVeh.idleRpm),0,1),redCut=clamp((currentVeh.maxRpm-gameState.rpm)/(.04*currentVeh.maxRpm),0,1);
      const tCurve=(.72+.55*Math.sin(rpmNorm*Math.PI*.92))*redCut*tuneM,revSpd=(currentVeh.cat==='bike'?2.15:(currentVeh.cat==='car'?1.6:1.08))*currentVeh.maxRpm*tuneM;
      let freeRpm=clamp(gameState.rpm+(effGas*revSpd*tCurve-(currentVeh.maxRpm*.3)*(1-effGas*.68))*dt,0,currentVeh.maxRpm);
      if(freeRpm<currentVeh.idleRpm&&effGas<.04)freeRpm=lerp(freeRpm,currentVeh.idleRpm,dt*6);

      if(!isNeutral&&clutchEngage>.02){
        const dir=Math.sign(ratio),wCirc=2*Math.PI*currentVeh.wheelR,cRpm=clamp((gameState.speed*dir)*(60/wCirc)*currentVeh.finalDrive*Math.abs(ratio),0,currentVeh.maxRpm*1.04),rpmEx=gameState.rpm-cRpm;
        const hiRev=effGas>.65&&rpmNorm>.52,dump=clutchDropRate>2.2||(clutchEngage>.82&&rpmEx>currentVeh.maxRpm*.36);
        if(!isAirborne&&hiRev&&dump&&rpmEx>currentVeh.maxRpm*.32){
          if(gameState.gear===1||gameState.gear===2||gameState.gear===-1)gameState.tireSlip=Math.max(gameState.tireSlip,is4x4?.52:.95);
          else if(gameState.gear>=3&&cRpm<currentVeh.maxRpm*.36){const par=canvas.parentElement;triggerEngineBlast(par.clientWidth*.48,par.clientHeight*.65);}
        }
        if(!gameState.engineDamaged){
          const sC=(gameState.tireSlip>.15||isAirborne)?.12:1,cStr=clamp(clutchEngage*dt*(currentVeh.cat==='bike'?6.5:9.5)*sC,0,.84),tC=clamp(cRpm+(effGas>.2?effGas*currentVeh.maxRpm*.15:0),0,currentVeh.maxRpm);
          gameState.rpm=clamp(lerp(freeRpm,tC,cStr),0,currentVeh.maxRpm);
          let dAcc=isAirborne?0:(dir*clutchEngage*weightFactor*surfaceGrip*currentVeh.torque*tuneM*(effGas*tCurve*Math.abs(ratio)*1.42+clamp(rpmEx*(1.65/currentVeh.maxRpm)*Math.abs(ratio),-2.4,4.2)));
          const maxG=(is4x4?12.5:9)*biome.grip*weatherGrip*(currentVeh.cat==='bike'||currentVeh.cat==='car'?1.25:.90);
          if(!isAirborne&&Math.abs(dAcc)>maxG&&(gameState.gear===1||gameState.gear===2)){gameState.tireSlip=Math.max(gameState.tireSlip,.55);dAcc=Math.sign(dAcc)*maxG;}else dAcc=clamp(dAcc,-13,13);
          if(!isAirborne&&gameState.tireSlip>.15){dAcc*=(1-.28*clamp(gameState.tireSlip,0,1));gameState.rpm=clamp(gameState.rpm+effGas*currentVeh.maxRpm*.35*dt,0,currentVeh.maxRpm);}
          if(!isAirborne&&effGas<.08&&gameState.gear>=1&&gameState.speed>3){dAcc+=-.32*Math.abs(ratio)*weightFactor;if((manualJake||((currentVeh.cat==='truck'||currentVeh.cat==='bus')&&macroSlope<-.035))&&gameState.speed>5){jakeActive=true;dAcc-=1.55*weightFactor;}}
          gameState.speed+=dAcc*dt;gameState.pitchAngle=lerp(gameState.pitchAngle,-dAcc*.003,dt*7);
          if(clutchEngage>.35&&gameState.rpm<currentVeh.idleRpm*1.12&&gameState.rpm>=currentVeh.idleRpm*.62)lugging=true;
          if(!isAirborne&&gameState.tireSlip<.2&&clutchEngage>.42&&gameState.rpm<currentVeh.idleRpm*.62){gameState.stallTimer+=dt;if(gameState.stallTimer>.18){gameState.engineRunning=false;gameState.rpm=0;playStallCoughSound();vibrateSafe(25);showToast('Engine stalled! Tap START','error',2000);}}else gameState.stallTimer=0;
        }
      }else{gameState.rpm=clamp(freeRpm,0,currentVeh.maxRpm);gameState.pitchAngle=lerp(gameState.pitchAngle,0,dt*6);}
      gameState.tireSlip=Math.max(0,gameState.tireSlip-dt*1.25);slipThisFrame=gameState.tireSlip;
      const smkInt=loadRatio*.55+climbStrain*.55;smokeTimer+=dt*(1+effGas*6+rpmNorm*3+smkInt*3);
      if(smokeTimer>.15&&particles.length<95){
        smokeTimer=0;const par=canvas.parentElement,ry=par.clientHeight*.65-getRoadHeight(gameState.distance)*15,vx=par.clientWidth*.48;
        if(currentVeh.cat==='truck'||currentVeh.cat==='bus'||currentVeh.cat==='tractor'||currentVeh.id==='bullet'){
          const ex=currentVeh.cat==='truck'?{x:16,y:-92}:(currentVeh.cat==='tractor'?{x:14,y:-74}:(currentVeh.cat==='bus'?{x:-118,y:-12}:{x:-34,y:-14}));
          particles.push({x:vx+ex.x,y:ry+ex.y,vx:-1.3-Math.random()*1.2-Math.max(0,gameState.speed*.08),vy:-1.2-Math.random(),r:4+effGas*5+smkInt*5,alpha:clamp(.25+effGas*.35+smkInt*.28,0,.85),kind:smkInt>.35?'dark':'grey'});
        }
      }
    }else{gameState.rpm=lerp(gameState.rpm,0,dt*8);gameState.pitchAngle=lerp(gameState.pitchAngle,0,dt*6);gameState.tireSlip=0;}

    if(!isAirborne)gameState.speed+=slopeAccel*dt;
    gameState.speed+=(-gameState.speed*(.014+Math.abs(gameState.speed)*(currentVeh.cat==='car'||currentVeh.cat==='bike'?.0011:.0026)))*dt;
    if(!isAirborne&&effBrake>.02){
      const bDec=14.8*effBrake*biome.grip*weatherGrip*(.55+.45*weightFactor);
      if(Math.abs(gameState.speed)<=bDec*dt)gameState.speed=0;else gameState.speed-=Math.sign(gameState.speed)*bDec*dt;
      gameState.pitchAngle=lerp(gameState.pitchAngle,effBrake*.028*Math.sign(gameState.speed),dt*8);
      if(gameState.brake>.72&&Math.abs(gameState.speed)>4&&fxCooldown.squeal<=0){playBrakeSqueal();fxCooldown.squeal=.28;}
    }
    gameState.distance+=gameState.speed*dt;

    updateAudio(dt,gameState.rpm,effGas,gameState.engineRunning,loadRatio,climbStrain,slipThisFrame,gameState.speed,jakeActive,lugging);
    updateHUD(clutchEngage,activeCargo,macroSlope,biome,effGas);
    drawSpeedometer();drawScene(dt,activeTrailer,activeCargo,biome);requestAnimationFrame(step);
  }

  function updateHUD(cEng,aCargo,mSlope,biome,effGas){
    elRpm.textContent=Math.round(gameState.rpm)+' RPM';elRpmBar.style.width=clamp((gameState.rpm/currentVeh.maxRpm)*100,0,100)+'%';
    elBiome.textContent=biome.name;elFuel.textContent=`Fuel ${Math.round(playerFuel)}%`;elCash.textContent=`Rs ${playerCash}`;elMeta.textContent=`${Math.round(gameState.distance)}m | ${aCargo}T`;
    const pG=Math.round(mSlope*100);elSlope.textContent=pG>=2?`↗ ${pG}%`:(pG<=-2?`↘ ${Math.abs(pG)}%`:'Flat');elSlope.className='slope-pill'+(pG>=2?' up':(pG<=-2?' down':''));
    $('fillClutch').style.height=(gameState.clutch*100)+'%';$('pctClutch').textContent=Math.round(gameState.clutch*100)+'%';
    $('fillBrake').style.height=(gameState.brake*100)+'%';$('pctBrake').textContent=Math.round(gameState.brake*100)+'%';
    $('fillGas').style.height=(gameState.gas*100)+'%';$('pctGas').textContent=Math.round(gameState.gas*100)+'%';
    elBiteCursor.style.left=`calc(${cEng*100}% - 2px)`;
    $('advBoostVal').textContent=((effGas*(gameState.rpm/currentVeh.maxRpm))*(sportTune?1.8:1.2)).toFixed(1)+'b';
    $('advTempVal').textContent=Math.round(78+(gameState.rpm/currentVeh.maxRpm)*22)+'°C';
    document.querySelectorAll('.btnStartBind').forEach(b=>{
      const isA=controlPanelMode==='advance';
      b.textContent=gameState.engineDamaged?'BLOWN':(gameState.starting?'...':(gameState.engineRunning?'ON':(isA?'IGN':'START')));
      b.className='c-btn btnStartBind '+(gameState.engineDamaged?'':(gameState.engineRunning?'start-on':'start-off'));
    });
  }

  function drawSpeedometer(){
    const w=speedoCanvas.width,h=speedoCanvas.height,cx=w/2,cy=h/2,r=w*.44;sCtx.clearRect(0,0,w,h);
    const isA=controlPanelMode==='advance'||currentVeh.cat==='plane',g=sCtx.createRadialGradient(cx,cy,r*.72,cx,cy,r);
    if(isA){g.addColorStop(0,'#0f172a');g.addColorStop(.86,'#1e293b');g.addColorStop(1,'#38bdf8');}else{g.addColorStop(0,'#fff');g.addColorStop(.86,'#f1f5f9');g.addColorStop(1,'#94a3b8');}
    sCtx.fillStyle=g;sCtx.beginPath();sCtx.arc(cx,cy,r,0,Math.PI*2);sCtx.fill();sCtx.strokeStyle=isA?'#38bdf8':'#334155';sCtx.lineWidth=4;sCtx.stroke();
    const maxS=currentVeh.cat==='plane'?Math.round(currentVeh.maxMs*1.94):((currentVeh.id==='blue_r1'||currentVeh.id==='naked_blk')?299:(currentVeh.cat==='car'||currentVeh.cat==='bike'?200:150)),sA=Math.PI*.75,sw=Math.PI*1.5;
    for(let i=0;i<=10;i++){const a=sA+(i/10)*sw;sCtx.strokeStyle=i>=8?'#ef4444':(isA?'#94a3b8':'#334155');sCtx.lineWidth=i%2===0?3.5:1.5;sCtx.beginPath();sCtx.moveTo(cx+Math.cos(a)*(r*.73),cy+Math.sin(a)*(r*.73));sCtx.lineTo(cx+Math.cos(a)*(r*.9),cy+Math.sin(a)*(r*.9));sCtx.stroke();}
    const val=currentVeh.cat==='plane'?Math.round(Math.abs(gameState.speed)*1.94):Math.round(Math.abs(gameState.speed)*3.6);
    sCtx.fillStyle=isA?'#f8fafc':'#0f172a';sCtx.font='bold 38px sans-serif';sCtx.textAlign='center';sCtx.fillText(val,cx,cy+34);
    sCtx.fillStyle=isA?'#38bdf8':'#64748b';sCtx.font='bold 14px sans-serif';sCtx.fillText(currentVeh.cat==='plane'?'KTS':'km/h',cx,cy+52);
    sCtx.fillStyle=currentVeh.cat==='plane'?'#facc15':(driveMode==='4x4'?'#ea580c':'#0284c7');sCtx.font='bold 14px sans-serif';sCtx.fillText(currentVeh.cat==='plane'?'AIR':driveMode,cx,cy-22);
    const nA=sA+clamp(val/maxS,0,1)*sw;sCtx.strokeStyle='#ef4444';sCtx.lineWidth=4.5;sCtx.beginPath();sCtx.moveTo(cx,cy);sCtx.lineTo(cx+Math.cos(nA)*(r*.76),cy+Math.sin(nA)*(r*.76));sCtx.stroke();
    sCtx.fillStyle=isA?'#38bdf8':'#1e293b';sCtx.beginPath();sCtx.arc(cx,cy,8,0,Math.PI*2);sCtx.fill();
  }

  // === DRAWING ===
  const F=c=>ctx.fillStyle=c,R=(x,y,w,h)=>ctx.fillRect(x,y,w,h);
  function drawAirportZone(axS,axE,ay,idx,isN){
    const w=axE-axS,tx=axS+w*.32;
    F('#cbd5e1');R(tx,ay-145,22,145);F('#475569');roundRectPath(ctx,tx-14,ay-170,50,26,4);ctx.fill();
    F(isN?'#fde047':'#38bdf8');R(tx-10,ay-165,42,14);ctx.strokeStyle='#ef4444';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(tx+11,ay-170);ctx.lineTo(tx+11,ay-192);ctx.stroke();
    F('#64748b');ctx.beginPath();ctx.arc(axS+w*.65,ay,78,Math.PI,0);ctx.fill();F('#1e293b');R(axS+w*.65-42,ay-48,84,48);
    F('#f8fafc');ctx.font='bold 10px sans-serif';ctx.textAlign='center';ctx.fillText(`AIRPORT ${idx===0?'DELHI INTL':'STRIP #'+idx}`,axS+w*.5,ay-182);ctx.textAlign='left';
    const wx=axS+140;F('#334155');R(wx,ay-48,3,48);F('#f97316');ctx.beginPath();ctx.moveTo(wx+3,ay-48);ctx.lineTo(wx+28,ay-43);ctx.lineTo(wx+28,ay-36);ctx.lineTo(wx+3,ay-38);ctx.closePath();ctx.fill();
    F('#1e293b');R(axS,ay-2,w,64);F('#f8fafc');for(let rx=axS+60;rx<axE-60;rx+=55)R(rx,ay+24,28,5);
    for(let k=0;k<4;k++){R(axS+18,ay+6+k*12,32,7);R(axE-50,ay+6+k*12,32,7);}
    for(let lx=axS+25;lx<axE;lx+=90){F(isN?'#38bdf8':'#0284c7');ctx.beginPath();ctx.arc(lx,ay+2,3,0,Math.PI*2);ctx.fill();}
  }
  function drawLargePetrolPump(fx,fy,isN){
    F('#334155');R(fx-115,fy-110,8,110);F('#ea580c');roundRectPath(ctx,fx-128,fy-128,34,42,4);ctx.fill();
    F('#fff');ctx.font='bold 7.5px sans-serif';ctx.fillText('DIESEL',fx-125,fy-114);ctx.fillText('PETROL',fx-125,fy-101);F('#facc15');ctx.fillText('24 HRS',fx-124,fy-89);
    F('#94a3b8');R(fx-92,fy-8,184,8);F('#e2e8f0');R(fx-76,fy-98,10,90);R(fx-5,fy-98,10,90);R(fx+66,fy-98,10,90);
    [-42,28,78].forEach((dx,i)=>{const mx=fx+dx-14;F(i===1?'#0284c7':'#dc2626');roundRectPath(ctx,mx,fy-46,22,38,3);ctx.fill();F('#0f172a');R(mx+3,fy-41,16,11);F('#22c55e');R(mx+5,fy-39,12,4);ctx.strokeStyle='#1e293b';ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(mx+22,fy-35);ctx.quadraticCurveTo(mx+29,fy-24,mx+22,fy-16);ctx.stroke();});
    F('#1d4ed8');roundRectPath(ctx,fx-96,fy-118,192,24,5);ctx.fill();F('#f97316');R(fx-96,fy-112,192,10);
    F('#fff');ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.fillText('INDIAN PETROL PUMP',fx,fy-102);ctx.textAlign='left';
    if(isN){const g=ctx.createLinearGradient(0,fy-94,0,fy);g.addColorStop(0,'rgba(254,249,195,.36)');g.addColorStop(1,'rgba(254,249,195,.02)');F(g);R(fx-90,fy-94,180,94);}
  }
  function drawBusStop(sx,sy,name,wL){
    F('#475569');R(sx-60,sy-56,4,56);R(sx+56,sy-56,4,56);F('#0284c7');roundRectPath(ctx,sx-66,sy-64,132,12,3);ctx.fill();
    F('#fff');ctx.font='bold 7.5px sans-serif';ctx.textAlign='center';ctx.fillText(name.slice(0,22),sx,sy-55);ctx.textAlign='left';F('#78350f');R(sx-48,sy-14,96,4);
    wL.forEach((p,i)=>{const px=sx-50+i*14;F('#1e293b');R(px-2,sy-12,2,12);R(px+2,sy-12,2,12);F(p.shirt);roundRectPath(ctx,px-4,sy-25,9,14,2);ctx.fill();F('#fcd34d');ctx.beginPath();ctx.arc(px+.5,sy-29,4,0,Math.PI*2);ctx.fill();});
  }
  function drawRoadSign(x,y,lbl,bg,fg){F('#475569');R(x-2,y-42,4,42);F(bg);ctx.strokeStyle='#0f172a';ctx.lineWidth=1.5;roundRectPath(ctx,x-26,y-62,52,22,4);ctx.fill();ctx.stroke();F(fg);ctx.font='bold 8.5px sans-serif';ctx.textAlign='center';ctx.fillText(lbl,x,y-48);ctx.textAlign='left';}

  function drawScene(dt,activeTrailer,activeCargo,biome){
    const par=canvas.parentElement,w=par.clientWidth,h=par.clientHeight;ctx.clearRect(0,0,w,h);
    const isPlane=currentVeh.cat==='plane',baseRoadY=h*(isPlane?.70:.65),pxM=isPlane?12:15,vehX=w*.48,camOff=gameState.distance*pxM,nextB=getBiomeInfo(gameState.distance+45);
    const isNight=weatherMode==='night',isRain=weatherMode==='rain',altBlend=isPlane?clamp(planeState.altitude/160,0,1):0;
    const sky=ctx.createLinearGradient(0,0,0,h*.82);
    sky.addColorStop(0,isNight?'#020617':(isRain?'#475569':lerpColor(lerpColor(biome.skyTop,nextB.skyTop,.25),'#0369a1',altBlend)));
    sky.addColorStop(1,isNight?'#1e293b':(isRain?'#94a3b8':lerpColor(lerpColor(biome.skyBot,nextB.skyBot,.25),'#bae6fd',altBlend)));
    F(sky);R(0,0,w,h);
    if(isNight){F('#f8fafc');for(let s=0;s<24;s++)R((s*97)%w,(s*53)%(h*.42),2,2);F('#fef9c3');ctx.beginPath();ctx.arc(w*.86,h*.16,18,0,Math.PI*2);ctx.fill();}
    else if(!isRain){F('#fde047');ctx.beginPath();ctx.arc(w*.88,h*.16,22,0,Math.PI*2);ctx.fill();}

    const shakeY=gameState.camShake>0?(Math.random()-.5)*gameState.camShake:0,camTrackY=smoothCamH*pxM,altZoom=isPlane?clamp(camZoomVal*(1-planeState.altitude*.0022),.34,1.2):camZoomVal;
    ctx.save();ctx.translate(w*.5+camPanX,baseRoadY+shakeY);ctx.scale(altZoom,altZoom);ctx.translate(-w*.5,-baseRoadY+camTrackY);
    const visL=-w*1.9,visR=w*2.9;

    F(isNight?'rgba(148,163,184,.25)':'rgba(255,255,255,.78)');
    clouds.forEach(c=>{const cx=((c.x-camOff*.15)%(w*4)+w*4)%(w*4)+visL,cy=baseRoadY-c.y-60;ctx.beginPath();ctx.arc(cx,cy,c.w*.22,0,Math.PI*2);ctx.arc(cx+c.w*.22,cy-12,c.w*.28,0,Math.PI*2);ctx.arc(cx+c.w*.48,cy,c.w*.22,0,Math.PI*2);ctx.fill();});

    F(isNight?'#0f172a':(biome.id==='snow'?'#cbd5e1':(biome.id==='desert'?'#fcd34d':'#64748b')));ctx.globalAlpha=.42;
    ctx.beginPath();ctx.moveTo(visL,baseRoadY-camTrackY+380);
    for(let i=Math.floor((camOff*.12+visL)/300)-1;i<=Math.ceil((camOff*.12+visR)/300)+1;i++){const mx=i*300-camOff*.12,mh=110+(Math.abs(i*31)%4)*38,mb=baseRoadY-camTrackY*.25;ctx.lineTo(mx+150,mb-mh);ctx.lineTo(mx+300,mb);}
    ctx.lineTo(visR,baseRoadY-camTrackY+380);ctx.closePath();ctx.fill();ctx.globalAlpha=1;

    F(isNight?'#1e293b':(biome.id==='desert'?'#fbbf24':(biome.id==='snow'?'#e2e8f0':'#86efac')));
    ctx.beginPath();ctx.moveTo(visL,baseRoadY-camTrackY+360);
    for(let i=Math.floor((camOff*.24+visL)/220)-1;i<=Math.ceil((camOff*.24+visR)/220)+1;i++){const hx=i*220-camOff*.24,hh=45+(Math.abs(i*13)%3)*22,hb=baseRoadY-camTrackY*.45;ctx.quadraticCurveTo(hx+110,hb-hh*1.35,hx+220,hb);}
    ctx.lineTo(visR,baseRoadY-camTrackY+360);ctx.closePath();ctx.fill();

    const wStartM=Math.max(0,gameState.distance+(visL-vehX)/pxM),wEndM=gameState.distance+(visR-vehX)/pxM;
    for(let idx=Math.floor(wStartM/22)-1;idx<=Math.ceil(wEndM/22)+1;idx++){
      if(idx<0)continue;const wm=idx*22;if(isAirportZone(wm,isPlane))continue;
      const bx=vehX+(wm-gameState.distance)*pxM,by=baseRoadY-getMacroHeight(wm)*pxM,bi=getBiomeInfo(wm),k=Math.abs(idx*23)%5;
      if(bi.id==='forest'){F('#5c3a21');R(bx,by-22,7,22);F(isNight?'#14532d':'#15803d');ctx.beginPath();ctx.moveTo(bx-18,by-18);ctx.lineTo(bx+3.5,by-78-k*8);ctx.lineTo(bx+25,by-18);ctx.closePath();ctx.fill();if(k===1){F('#78350f');R(bx+45,by-36,56,36);F('#b45309');R(bx+41,by-44,64,10);}}
      else if(bi.id==='farms'){if(k===0||k===3){F('#fef3c7');R(bx,by-40,62,40);F('#dc2626');ctx.beginPath();ctx.moveTo(bx-6,by-40);ctx.lineTo(bx+31,by-62);ctx.lineTo(bx+68,by-40);ctx.closePath();ctx.fill();F('#78350f');R(bx+12,by-22,13,22);F(isNight?'#fde047':'#38bdf8');R(bx+35,by-26,15,13);if(k===3){F('#b91c1c');ctx.font='bold 8px sans-serif';ctx.fillText('DHABA',bx+16,by-30);}}else{F('#84cc16');R(bx,by-10,80,10);F('#78350f');R(bx+40,by-40,6,40);F('#22c55e');ctx.beginPath();ctx.arc(bx+43,by-46,20,0,Math.PI*2);ctx.fill();}}
      else if(bi.id==='mountain'){F('#64748b');ctx.beginPath();ctx.moveTo(bx-10,by);ctx.lineTo(bx+26,by-68-k*14);ctx.lineTo(bx+68,by);ctx.closePath();ctx.fill();F('#166534');ctx.beginPath();ctx.moveTo(bx+70,by-10);ctx.lineTo(bx+84,by-56);ctx.lineTo(bx+98,by-10);ctx.closePath();ctx.fill();}
      else if(bi.id==='city'){const bh=85+k*22,bw=72+(k%2)*18;F(isNight?'#1e293b':['#cbd5e1','#e2e8f0','#fde68a','#fed7aa','#bfdbfe'][k]);R(bx,by-bh,bw,bh);F(isNight?'#fde047':'#38bdf8');for(let wy=by-bh+12;wy<by-26;wy+=18)for(let wx=bx+10;wx<bx+bw-14;wx+=18)R(wx,wy,10,11);F('#475569');R(bx-16,by-72,3,72);R(bx-16,by-72,14,3);F('#fef08a');R(bx-6,by-69,7,4);}
      else if(bi.id==='desert'){F('#d97706');ctx.beginPath();ctx.moveTo(bx-20,by);ctx.quadraticCurveTo(bx+40,by-36-k*6,bx+100,by);ctx.fill();F('#15803d');R(bx+30,by-34,6,34);R(bx+22,by-26,8,5);R(bx+36,by-22,8,5);}
      else{F('#475569');R(bx,by-20,6,20);F('#0f766e');ctx.beginPath();ctx.moveTo(bx-16,by-16);ctx.lineTo(bx+3,by-72);ctx.lineTo(bx+22,by-16);ctx.closePath();ctx.fill();F('#fff');ctx.beginPath();ctx.moveTo(bx-7,by-44);ctx.lineTo(bx+3,by-72);ctx.lineTo(bx+13,by-44);ctx.closePath();ctx.fill();}
    }

    const pS=Math.max(0,Math.floor((wStartM-450)/1650)),pE=Math.ceil((wEndM-450)/1650);
    for(let pi=pS;pi<=pE;pi++){const pm=getPumpPos(pi);if(pm>=wStartM-30&&pm<=wEndM+30&&!isAirportZone(pm,isPlane))drawLargePetrolPump(vehX+(pm-gameState.distance)*pxM,baseRoadY-getMacroHeight(pm)*pxM,isNight);}
    if(currentVeh.cat==='bus'){const bS=Math.max(0,Math.floor((wStartM-180)/360)-1),bE=Math.ceil((wEndM-180)/360)+1;for(let bi=bS;bi<=bE;bi++){const st=getBusStopAtIndex(bi);if(st.m>=wStartM-25&&st.m<=wEndM+25)drawBusStop(vehX+(st.m-gameState.distance)*pxM,baseRoadY-getMacroHeight(st.m)*pxM,st.name,st.waiting);}}

    if(playMode==='mission'&&activeMission&&(activeMission.type==='delivery'||activeMission.type==='flight')&&activeMission.targetM>=wStartM-30&&activeMission.targetM<=wEndM+30){
      const tx=vehX+(activeMission.targetM-gameState.distance)*pxM,ty=baseRoadY-getMacroHeight(activeMission.targetM)*pxM;
      F('#1e293b');R(tx-2,ty-85,4,85);F('#22c55e');ctx.beginPath();ctx.moveTo(tx+2,ty-85);ctx.lineTo(tx+48,ty-71);ctx.lineTo(tx+2,ty-57);ctx.closePath();ctx.fill();
      F('#fff');ctx.font='bold 9px sans-serif';ctx.fillText(isPlane?'LAND':'DROP',tx+7,ty-68);
    }

    const pts=[];for(let sx=visL;sx<=visR;sx+=6){const wm=gameState.distance+(sx-vehX)/pxM;pts.push({sx,sy:baseRoadY-getRoadHeight(wm)*pxM});}
    F(isNight?'#1e293b':(biome.id==='desert'?'#eab308':(biome.id==='snow'?'#f8fafc':'#4ade80')));
    ctx.beginPath();ctx.moveTo(pts[0].sx,pts[0].sy-5);for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i].sx,pts[i].sy-5);ctx.lineTo(pts[pts.length-1].sx,pts[pts.length-1].sy+900);ctx.lineTo(pts[0].sx,pts[0].sy+900);ctx.closePath();ctx.fill();

    const rG=ctx.createLinearGradient(0,baseRoadY-40,0,baseRoadY+120);rG.addColorStop(0,biome.id==='snow'?'#94a3b8':'#64748b');rG.addColorStop(.4,biome.id==='snow'?'#cbd5e1':'#334155');rG.addColorStop(1,'#1e293b');
    F(rG);ctx.beginPath();ctx.moveTo(pts[0].sx,pts[0].sy);for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i].sx,pts[i].sy);ctx.lineTo(pts[pts.length-1].sx,pts[pts.length-1].sy+900);ctx.lineTo(pts[0].sx,pts[0].sy+900);ctx.closePath();ctx.fill();
    ctx.beginPath();ctx.moveTo(pts[0].sx,pts[0].sy+2);for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i].sx,pts[i].sy+2);ctx.strokeStyle='#f8fafc';ctx.lineWidth=2.5;ctx.stroke();

    ctx.strokeStyle='#facc15';ctx.lineWidth=4;
    for(let d=Math.floor(wStartM/6);d<=Math.ceil(wEndM/6);d++){if(d<0)continue;const m1=d*6;if(isAirportZone(m1,isPlane))continue;const m2=m1+2.8;ctx.beginPath();ctx.moveTo(vehX+(m1-gameState.distance)*pxM,baseRoadY-getRoadHeight(m1)*pxM+26);ctx.lineTo(vehX+(m2-gameState.distance)*pxM,baseRoadY-getRoadHeight(m2)*pxM+26);ctx.stroke();}

    if(isPlane&&wStartM<=RUNWAY_LEN&&wEndM>=0)drawAirportZone(vehX+(0-gameState.distance)*pxM,vehX+(RUNWAY_LEN-gameState.distance)*pxM,baseRoadY,0,isNight);
    for(let k=Math.max(1,Math.floor(wStartM/AIRPORT_INTERVAL));k<=Math.ceil(wEndM/AIRPORT_INTERVAL)+1;k++){const aS=k*AIRPORT_INTERVAL-400,aE=aS+RUNWAY_LEN;if(aE>=wStartM&&aS<=wEndM)drawAirportZone(vehX+(aS-gameState.distance)*pxM,vehX+(aE-gameState.distance)*pxM,baseRoadY,k,isNight);}

    if(!isPlane){
      for(let si=Math.max(0,Math.floor(wStartM/480)-1);si<=Math.ceil(wEndM/480)+1;si++){
        const sbM=getBreakerAtSeg(si),sM=sbM-24;if(sbM<120||isAirportZone(sbM,false))continue;
        if(sM>=wStartM&&sM<=wEndM)drawRoadSign(vehX+(sM-gameState.distance)*pxM,baseRoadY-getRoadHeight(sM)*pxM,'⚠ BUMP','#facc15','#0f172a');
        if(sbM>=wStartM-6&&sbM<=wEndM+6){const bx=vehX+(sbM-gameState.distance)*pxM,by=baseRoadY-getRoadHeight(sbM)*pxM;for(let k=-4;k<=4;k++){F(k%2===0?'#facc15':'#0f172a');R(bx+k*6-3,by-1,6,12);}}
      }
    }

    const vehH=isPlane?planeState.altitude:getRoadHeight(gameState.distance);
    if(!isPlane&&gameState.tireSlip>.2&&gameState.verticalOffset<.06){
      const rx=currentVeh.cat==='bike'?vehX-28:(currentVeh.cat==='car'?vehX-36:vehX-50),ryT=baseRoadY-vehH*pxM;
      particles.push({x:rx+(Math.random()-.5)*10,y:ryT-4,vx:-2-Math.random()*2,vy:-.4-Math.random(),r:6+Math.random()*7,alpha:.55,kind:'tire'});
      if(driveMode==='4x4'){const fx=currentVeh.cat==='bike'?vehX+28:(currentVeh.cat==='car'?vehX+36:vehX+54);particles.push({x:fx+(Math.random()-.5)*8,y:ryT-4,vx:-2-Math.random()*2,vy:-.4-Math.random(),r:5+Math.random()*6,alpha:.45,kind:'tire'});}
    }

    const fp=dt*60;
    for(let i=particles.length-1;i>=0;i--){
      const p=particles[i];p.x+=p.vx*fp;p.y+=p.vy*fp;p.r+=.3*fp;p.alpha-=dt*(p.kind==='fire'?1.6:.9);
      if(p.alpha<=0){particles.splice(i,1);continue;}
      F(p.kind==='fire'?`rgba(249,115,22,${p.alpha})`:(p.kind==='dark'?`rgba(45,45,45,${p.alpha})`:(p.kind==='tire'?`rgba(235,240,245,${p.alpha})`:`rgba(140,145,150,${p.alpha})`)));
      ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill();
    }

    if(isPlane){
      drawPlane(vehX,baseRoadY-planeState.altitude*pxM,currentVeh,-planeState.pitchDeg*Math.PI/180,planeState.altitude<.1?gameState.distance/currentVeh.wheelR:0);
    }else{
      const fAxM=(currentVeh.cat==='car'||currentVeh.cat==='bike')?2.4:3.6,rAxM=(currentVeh.cat==='car'||currentVeh.cat==='bike')?2.4:4.2;
      const totalPitch=-Math.atan2(getRoadHeight(gameState.distance+fAxM)-getRoadHeight(gameState.distance-rAxM),fAxM+rAxM)+gameState.pitchAngle+gameState.dynPitch;
      const sagPx=clamp((activeCargo/50)*5,0,5),engVibe=gameState.engineRunning?Math.sin(performance.now()*.06)*.6:0;
      const vehGroundY=baseRoadY-vehH*pxM-gameState.verticalOffset*pxM*1.4+gameState.suspensionOffset*16+engVibe,wheelRot=gameState.distance/currentVeh.wheelR;

      if((isNight||isRain||beamLevel===2)&&beamLevel>0){
        ctx.save();ctx.translate(vehX,vehGroundY-22);ctx.rotate(totalPitch);
        const bX=currentVeh.cat==='bike'?28:76,bLen=beamLevel===2?340:240,bm=ctx.createLinearGradient(bX,0,bX+bLen,0);
        bm.addColorStop(0,(isNight||beamLevel===2)?'rgba(254,240,138,.52)':'rgba(254,240,138,.18)');bm.addColorStop(1,'rgba(254,240,138,0)');
        F(bm);ctx.beginPath();ctx.moveTo(bX,-4);ctx.lineTo(bX+bLen,-50);ctx.lineTo(bX+bLen,40);ctx.lineTo(bX,6);ctx.closePath();ctx.fill();ctx.restore();
      }
      const cargoVis=(playMode==='mission'&&activeMission&&activeMission.visual)?activeMission.visual:'crates';
      if(currentVeh.cat==='truck'&&cargoVis==='tochan')drawTochanCar(vehX-150,baseRoadY-getRoadHeight(gameState.distance-9.5)*pxM,wheelRot);
      if(activeTrailer!=='none'){
        const isS=currentVeh.id.startsWith('semi_'),hOff=currentVeh.cat==='tractor'?2.8:(isS?4.1:8.1),trAx=hOff+(trailerType==='trolley'?5.8:10.5);
        drawTrailer(vehX,baseRoadY-getRoadHeight(gameState.distance-hOff)*pxM+gameState.suspensionOffset*12,activeTrailer,wheelRot,activeCargo,-Math.atan2(getRoadHeight(gameState.distance-hOff)-getRoadHeight(gameState.distance-trAx),trAx-hOff),sagPx,cargoVis);
      }
      drawVehicle(vehX,vehGroundY,currentVeh,totalPitch,wheelRot,activeCargo,sagPx,cargoVis);
    }

    for(let i=Math.floor((camOff*1.16+visL)/240)-1;i<=Math.ceil((camOff*1.16+visR)/240)+1;i++){const fx=i*240-camOff*1.16;F('rgba(15,23,42,.55)');R(fx,baseRoadY-camTrackY+55,6,36);F('#facc15');R(fx,baseRoadY-camTrackY+60,6,6);}
    ctx.restore();

    if(isRain||biome.id==='snow'){
      const isSnow=biome.id==='snow'&&!isRain;ctx.strokeStyle='rgba(226,232,240,.55)';F('rgba(255,255,255,.8)');ctx.lineWidth=1.4;
      weatherDrops.forEach(d=>{d.y+=dt*(isSnow?.25:1.4)*d.s;d.x-=dt*(isSnow?.08:.25)+gameState.speed*dt*.004;if(d.y>1)d.y=0;if(d.x<0)d.x+=1;if(d.x>1)d.x-=1;const sx=d.x*w,sy=d.y*h;if(isSnow){ctx.beginPath();ctx.arc(sx,sy,2.2,0,Math.PI*2);ctx.fill();}else{ctx.beginPath();ctx.moveTo(sx,sy);ctx.lineTo(sx-4,sy+d.l);ctx.stroke();}});
    }
    if(wiperOn&&!isPlane){
      const ang=-Math.PI*.15-Math.abs(Math.sin(wiperPhase))*Math.PI*.68;ctx.strokeStyle='rgba(15,23,42,.55)';ctx.lineWidth=4;
      [w*.35,w*.65].forEach(wx=>{ctx.beginPath();ctx.moveTo(wx,h*.92);ctx.lineTo(wx+Math.cos(ang)*h*.52,h*.92+Math.sin(ang)*h*.52);ctx.stroke();});
    }
  }

  function drawPlane(x,groundY,v,pitchRad,wheelRot){
    ctx.save();ctx.translate(x,groundY-(planeState.gearDown?14:6));ctx.rotate(pitchRad);
    const propSpin=gameState.engineRunning?Math.sin(performance.now()*(.04+planeState.throttle*.08)):1;
    if(planeState.gearDown){ctx.strokeStyle='#334155';ctx.lineWidth=3.5;ctx.beginPath();ctx.moveTo(-18,4);ctx.lineTo(-22,16);ctx.moveTo(36,4);ctx.lineTo(40,16);ctx.stroke();drawWheel(-22,16,7,wheelRot);drawWheel(40,16,6,wheelRot);}
    if(v.id==='cessna172'){
      F('#f8fafc');roundRectPath(ctx,-56,-14,108,22,[6,14,4,4]);ctx.fill();ctx.strokeStyle='#94a3b8';ctx.lineWidth=1.2;ctx.stroke();
      F('#dc2626');R(-52,-4,98,5);ctx.beginPath();ctx.moveTo(-54,-12);ctx.lineTo(-64,-34);ctx.lineTo(-42,-12);ctx.closePath();ctx.fill();
      F('#38bdf8');ctx.beginPath();ctx.moveTo(-8,-14);ctx.lineTo(6,-26);ctx.lineTo(30,-26);ctx.lineTo(40,-14);ctx.closePath();ctx.fill();
      F('#dc2626');roundRectPath(ctx,-16,-28,44,6,3);ctx.fill();F('#1e293b');R(52,-8,6,10);F('rgba(15,23,42,.75)');R(56,-4-propSpin*24,3,propSpin*48);
    }else if(v.id==='airbus320'){
      const g=ctx.createLinearGradient(0,-24,0,10);g.addColorStop(0,'#fff');g.addColorStop(1,'#cbd5e1');F(g);roundRectPath(ctx,-108,-20,218,30,[10,28,12,8]);ctx.fill();
      F('#0284c7');ctx.beginPath();ctx.moveTo(-104,-14);ctx.lineTo(-124,-54);ctx.lineTo(-88,-54);ctx.lineTo(-74,-16);ctx.closePath();ctx.fill();
      F('#0f172a');ctx.beginPath();ctx.moveTo(84,-16);ctx.lineTo(100,-8);ctx.lineTo(84,-8);ctx.closePath();ctx.fill();
      F('#38bdf8');for(let wx=-62;wx<=66;wx+=13)R(wx,-12,7,6);F('#94a3b8');ctx.beginPath();ctx.moveTo(-22,2);ctx.lineTo(24,2);ctx.lineTo(8,14);ctx.lineTo(-32,12);ctx.closePath();ctx.fill();
      F('#0284c7');roundRectPath(ctx,-4,8,34,16,5);ctx.fill();F('#1e293b');R(28,10,4,12);
    }else if(v.id==='su30_jet'){
      F('#64748b');ctx.beginPath();ctx.moveTo(-88,2);ctx.lineTo(-40,-12);ctx.lineTo(35,-12);ctx.lineTo(94,2);ctx.lineTo(35,10);ctx.lineTo(-88,8);ctx.closePath();ctx.fill();
      F('#475569');ctx.beginPath();ctx.moveTo(-76,-8);ctx.lineTo(-92,-40);ctx.lineTo(-58,-10);ctx.closePath();ctx.fill();
      F('#fde047');ctx.globalAlpha=.75;ctx.beginPath();ctx.moveTo(16,-11);ctx.quadraticCurveTo(38,-24,56,-8);ctx.closePath();ctx.fill();ctx.globalAlpha=1;
      F('#334155');ctx.beginPath();ctx.moveTo(-36,2);ctx.lineTo(12,2);ctx.lineTo(-10,13);ctx.closePath();ctx.fill();
      if(gameState.engineRunning&&(planeState.afterburner||planeState.throttle>.65)){const fl=planeState.afterburner?58:26;F('#f97316');ctx.beginPath();ctx.moveTo(-88,0);ctx.lineTo(-88-fl-Math.random()*16,4);ctx.lineTo(-88,9);ctx.closePath();ctx.fill();F('#fef08a');ctx.beginPath();ctx.moveTo(-88,2);ctx.lineTo(-88-fl*.5,4);ctx.lineTo(-88,7);ctx.closePath();ctx.fill();}
    }else{
      F('#4d7c0f');roundRectPath(ctx,-98,-24,186,32,[12,22,8,6]);ctx.fill();ctx.beginPath();ctx.moveTo(-94,-20);ctx.lineTo(-112,-58);ctx.lineTo(-76,-58);ctx.lineTo(-62,-22);ctx.closePath();ctx.fill();
      F('#0f172a');R(62,-16,18,9);F('#365314');roundRectPath(ctx,-36,-28,68,8,3);ctx.fill();
      [14,34].forEach(px=>{F('#1e293b');R(px,-22,14,10);F('rgba(15,23,42,.75)');R(px+13,-17-propSpin*18,3,propSpin*36);});
    }
    if(planeState.spoilerOn){F('#ef4444');R(-16,-14,16,4);}if(planeState.flapsDeg>0){F('#facc15');R(-30,8,20,4);}
    ctx.restore();
  }

  function drawWheel(wx,wy,r,rot,hubC='#cbd5e1',rim=null){
    ctx.save();ctx.translate(wx,wy);F('rgba(15,23,42,.42)');ctx.beginPath();ctx.ellipse(0,r+1,r*.9,3,0,0,Math.PI*2);ctx.fill();
    ctx.rotate(rot);F('#0f172a');ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#334155';ctx.lineWidth=2;ctx.stroke();
    if(rim){ctx.strokeStyle=rim;ctx.lineWidth=1.6;ctx.beginPath();ctx.arc(0,0,r*.68,0,Math.PI*2);ctx.stroke();}
    const rg=ctx.createRadialGradient(0,0,2,0,0,r*.58);rg.addColorStop(0,'#f8fafc');rg.addColorStop(1,hubC);
    F(rg);ctx.beginPath();ctx.arc(0,0,r*.58,0,Math.PI*2);ctx.fill();F('#475569');ctx.beginPath();ctx.arc(0,0,r*.2,0,Math.PI*2);ctx.fill();
    for(let i=0;i<5;i++){const a=(i/5)*Math.PI*2;ctx.strokeStyle='#475569';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(Math.cos(a)*r*.5,Math.sin(a)*r*.5);ctx.stroke();}
    ctx.restore();
  }

  function drawMissionCargoVisual(x,y,width,maxH,tons,visual){
    if(tons<=0&&visual!=='cars'&&visual!=='machine')return;
    if(visual==='cars'){[x+18,x+width-58].forEach((cx,i)=>{if(cx<x)return;F(i===0?'#ef4444':'#3b82f6');ctx.beginPath();ctx.moveTo(cx,y-4);ctx.lineTo(cx+4,y-16);ctx.lineTo(cx+16,y-24);ctx.lineTo(cx+36,y-24);ctx.lineTo(cx+46,y-14);ctx.lineTo(cx+52,y-4);ctx.closePath();ctx.fill();F('#7dd3fc');R(cx+16,y-21,18,8);F('#0f172a');ctx.beginPath();ctx.arc(cx+12,y-3,5,0,Math.PI*2);ctx.arc(cx+40,y-3,5,0,Math.PI*2);ctx.fill();});return;}
    if(visual==='machine'){const mx=x+width*.32;F('#1e293b');roundRectPath(ctx,mx-24,y-10,48,9,4);ctx.fill();F('#eab308');roundRectPath(ctx,mx-18,y-34,34,24,3);ctx.fill();F('#38bdf8');R(mx-2,y-31,14,12);ctx.strokeStyle='#ca8a04';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(mx+14,y-24);ctx.lineTo(mx+34,y-44);ctx.lineTo(mx+46,y-20);ctx.stroke();return;}
    if(visual==='sugarcane'){for(let i=0;i<6;i++){F(i%2===0?'#84cc16':'#a16207');R(x+4,y-10-i*7,width-8,6);}return;}
    if(visual==='fodder'||visual==='sand'){F(visual==='fodder'?'#22c55e':'#d97706');ctx.beginPath();ctx.moveTo(x+4,y);ctx.quadraticCurveTo(x+width*.5,y-50,x+width-4,y);ctx.fill();return;}
    if(visual==='logs'||visual==='pipes'){for(let r=0;r<3;r++){F(visual==='pipes'?'#94a3b8':(r%2===0?'#78350f':'#92400e'));roundRectPath(ctx,x+6,y-(r+1)*11,width-12,10,4);ctx.fill();}return;}
    if(visual==='drums'){for(let dx=x+6;dx<x+width-18;dx+=18){F('#0284c7');R(dx,y-24,14,24);F('#e2e8f0');R(dx,y-14,14,3);}return;}
    const colA=visual==='bricks'?'#dc2626':(visual==='wheat'?'#fef3c7':'#d97706'),colB=visual==='bricks'?'#991b1b':(visual==='wheat'?'#fde68a':'#b45309'),rows=Math.max(1,Math.ceil(tons/10)),bW=20,bH=10,cols=Math.floor((width-8)/(bW+2));
    for(let r=0;r<rows;r++){const cy=y-(r+1)*(bH+1);if(y-cy>maxH)break;for(let c=0;c<cols;c++){F((c+r)%2===0?colA:colB);roundRectPath(ctx,x+4+c*(bW+2),cy,bW,bH,2);ctx.fill();}}
  }

  function drawTochanCar(tx,groundY,wheelRot){
    ctx.save();ctx.translate(tx,groundY-12);ctx.strokeStyle='#475569';ctx.lineWidth=3.5;ctx.beginPath();ctx.moveTo(42,-6);ctx.lineTo(80,-14);ctx.stroke();
    ctx.rotate(-.12);F('#3b82f6');ctx.beginPath();ctx.moveTo(-45,2);ctx.lineTo(-42,-14);ctx.lineTo(-22,-28);ctx.lineTo(16,-28);ctx.lineTo(34,-14);ctx.lineTo(48,-8);ctx.lineTo(48,2);ctx.closePath();ctx.fill();
    F('#7dd3fc');R(-18,-24,30,10);drawWheel(-28,4,10,wheelRot);drawWheel(28,2,10,0);ctx.restore();
  }

  function drawTrailer(vx,groundY,type,rot,tons,trPitch,sagPx,visual){
    ctx.save();const isS=currentVeh.id.startsWith('semi_'),hX=currentVeh.cat==='tractor'?vx-42:(currentVeh.id==='semi_usa'?vx-64:(isS?vx-40:vx-122));
    ctx.translate(hX,groundY-17);ctx.rotate(trPitch);F('#334155');R(-24,-2+sagPx*.5,28,5);
    if(type==='trolley'){
      ctx.save();ctx.translate(0,sagPx);F('#1e293b');R(-138,-4,115,8);F('#0369a1');R(-138,-46,114,42);
      drawMissionCargoVisual(-136,-6,110,56,tons,visual);F('rgba(2,132,199,.35)');R(-138,-46,114,42);ctx.strokeStyle='#facc15';ctx.lineWidth=2;ctx.strokeRect(-138,-46,114,42);F('#facc15');R(-138,-28,114,4);ctx.restore();
      drawWheel(-104,5,14,rot);drawWheel(-64,5,14,rot);
    }else{
      const cB=currentVeh.id==='semi_euro_wb'?'#1e293b':(currentVeh.id==='semi_euro_blue'?'#2563eb':(currentVeh.id==='semi_usa'?'#cbd5e1':'#f8fafc'));
      ctx.save();ctx.translate(0,sagPx);F('#0f172a');R(-216,-5,192,8);
      if(visual==='cars'||visual==='machine'||visual==='logs'||visual==='pipes'){F('#334155');R(-216,-12,189,10);drawMissionCargoVisual(-210,-12,178,60,tons,visual);}
      else{F(cB);R(-216,-80,189,75);ctx.strokeStyle='#334155';ctx.lineWidth=1.5;ctx.strokeRect(-216,-80,189,75);F('rgba(15,23,42,.75)');R(-202,-68,160,56);drawMissionCargoVisual(-200,-12,156,54,tons,visual);ctx.strokeStyle=currentVeh.id==='semi_euro_wb'?'#94a3b8':'#facc15';ctx.lineWidth=1.5;ctx.strokeRect(-202,-68,160,56);F('#fff');ctx.font='bold 8px sans-serif';ctx.fillText(`LOAD: ${tons} TON`,-146,-71);}
      ctx.restore();drawWheel(-192,5,14,rot);drawWheel(-160,5,14,rot);drawWheel(-128,5,14,rot);
    }
    ctx.restore();
  }

  function drawVehicle(x,groundY,v,pitch,wheelRot,tons,sagPx,visual){
    ctx.save();const brk=gameState.brake>.08||parkBrake,blink=hazardOn&&(Math.floor(performance.now()/300)%2===0);
    if(v.cat==='truck'){
      ctx.translate(x,groundY-17);ctx.rotate(pitch);
      if(v.id==='semi_usa'){
        ctx.save();ctx.translate(0,sagPx*.7);F('#0f172a');R(-82,-8,168,10);F('#cbd5e1');roundRectPath(ctx,-18,-5,36,12,3);ctx.fill();F('#e2e8f0');R(-20,-96,6,88);
        const rg=ctx.createLinearGradient(0,-82,0,0);rg.addColorStop(0,'#ef4444');rg.addColorStop(1,'#991b1b');F(rg);roundRectPath(ctx,-60,-78,56,70,5);ctx.fill();roundRectPath(ctx,-4,-74,34,66,3);ctx.fill();roundRectPath(ctx,30,-48,54,42,[3,10,2,2]);ctx.fill();
        F('#38bdf8');R(6,-68,22,18);F('#cbd5e1');R(22,-72,12,4);F('#f8fafc');R(78,-46,7,38);F('#e2e8f0');roundRectPath(ctx,74,-8,16,11,2);ctx.fill();F('#fef08a');R(72,-20,8,6);ctx.restore();
        drawWheel(-62,5,16,wheelRot);drawWheel(-28,5,16,wheelRot);drawWheel(62,5,16,wheelRot);
      }else if(v.id==='semi_euro_wb'||v.id==='semi_euro_blue'){
        ctx.save();ctx.translate(0,sagPx*.7);F('#0f172a');R(-55,-8,125,10);F('#cbd5e1');roundRectPath(ctx,-18,-5,32,11,2);ctx.fill();
        const cg=ctx.createLinearGradient(0,-86,0,0);cg.addColorStop(0,v.color);cg.addColorStop(1,v.id==='semi_euro_blue'?'#1e3a8a':'#cbd5e1');F(cg);roundRectPath(ctx,8,-84,62,82,[8,10,3,3]);ctx.fill();
        if(v.id==='semi_euro_blue'){F('#1d4ed8');ctx.beginPath();ctx.moveTo(8,-84);ctx.lineTo(38,-96);ctx.lineTo(64,-84);ctx.fill();}
        F('#0f172a');R(46,-74,24,26);F('#38bdf8');R(22,-72,18,22);F('#334155');R(62,-38,8,26);F('#fef08a');R(63,-12,7,5);ctx.restore();
        drawWheel(-34,5,16,wheelRot);drawWheel(48,5,16,wheelRot);
      }else if(v.id==='leyland_tipper'){
        ctx.save();ctx.translate(0,sagPx);F('#0f172a');R(-124,-8,204,10);F('#475569');ctx.beginPath();ctx.moveTo(-124,-74);ctx.lineTo(14,-74);ctx.lineTo(24,-86);ctx.lineTo(10,-86);ctx.lineTo(10,-8);ctx.lineTo(-124,-8);ctx.closePath();ctx.fill();
        for(let rx=-108;rx<=-12;rx+=18){F('#334155');R(rx,-72,4,62);}F('#facc15');R(6,-72,4,62);
        if(tons>0)drawMissionCargoVisual(-120,-72,126,26,tons,visual==='sand'?'sand':'bricks');
        F('#f8fafc');roundRectPath(ctx,18,-72,62,70,[4,6,2,2]);ctx.fill();F('#38bdf8');R(46,-66,30,24);R(24,-64,18,22);F('#1e293b');R(72,-34,8,20);F('#fef08a');R(74,-14,6,5);ctx.restore();
        drawWheel(-104,5,15,wheelRot);drawWheel(-68,5,15,wheelRot);drawWheel(4,5,15,wheelRot);drawWheel(56,5,15,wheelRot);
      }else if(v.id==='eicher_cage'){
        ctx.save();ctx.translate(0,sagPx);F('#0f172a');R(-124,-8,204,10);F('#ea580c');R(-124,-46,136,38);F('#facc15');R(-124,-30,136,4);
        if(tons>0||visual==='cars'||visual==='machine')drawMissionCargoVisual(-120,-46,128,38,tons,visual);
        ctx.strokeStyle='#c2410c';ctx.lineWidth=2.5;ctx.strokeRect(-124,-86,136,40);for(let cx=-104;cx<=0;cx+=18){ctx.beginPath();ctx.moveTo(cx,-86);ctx.lineTo(cx,-46);ctx.stroke();}
        F('#ea580c');ctx.beginPath();ctx.moveTo(18,2);ctx.lineTo(18,-72);ctx.lineTo(66,-72);ctx.lineTo(80,-34);ctx.lineTo(80,2);ctx.closePath();ctx.fill();
        F('#38bdf8');R(46,-66,24,28);R(24,-64,18,24);F('#1e293b');R(72,-30,8,16);F('#fef08a');R(72,-14,8,6);ctx.restore();
        drawWheel(-98,5,16,wheelRot);drawWheel(-60,5,16,wheelRot);drawWheel(54,5,16,wheelRot);
      }else if(v.id==='red_container'){
        ctx.save();ctx.translate(0,sagPx);F('#0f172a');R(-124,-8,204,10);F('#e2e8f0');R(-124,-84,136,76);
        if(tons>0){F('rgba(15,23,42,.72)');R(-114,-70,114,52);drawMissionCargoVisual(-112,-18,110,50,tons,visual);}
        F('#ef4444');roundRectPath(ctx,18,-82,62,80,[6,8,2,2]);ctx.fill();F('#38bdf8');R(46,-72,30,26);R(24,-70,18,22);F('#fef08a');R(73,-14,7,6);ctx.restore();
        drawWheel(-102,5,15,wheelRot);drawWheel(-70,5,15,wheelRot);drawWheel(4,5,15,wheelRot);drawWheel(56,5,15,wheelRot);
      }else{
        ctx.save();ctx.translate(0,sagPx);F('#0f172a');R(-122,-8,200,10);F('#dc2626');R(-122,-52,134,44);F('#facc15');R(-122,-38,134,6);F('#0284c7');R(-122,-24,134,6);
        if(tons>0||visual==='cars'||visual==='machine')drawMissionCargoVisual(-118,-52,126,38,tons,visual);
        ctx.strokeStyle='#d97706';ctx.lineWidth=2;ctx.strokeRect(-122,-80,134,28);F('#0284c7');ctx.beginPath();ctx.moveTo(18,2);ctx.lineTo(18,-74);ctx.lineTo(66,-74);ctx.lineTo(80,-34);ctx.lineTo(80,2);ctx.closePath();ctx.fill();
        F('#facc15');ctx.beginPath();ctx.moveTo(22,-74);ctx.lineTo(44,-92);ctx.lineTo(66,-74);ctx.closePath();ctx.fill();F('#38bdf8');R(46,-68,26,24);R(24,-66,18,22);F('#fef08a');R(73,-15,7,6);ctx.restore();
        drawWheel(-100,5,16,wheelRot,'#38bdf8');drawWheel(-54,5,16,wheelRot,'#38bdf8');drawWheel(54,5,16,wheelRot,'#38bdf8');
      }
      if(brk){F('#ef4444');R(-126,-8+sagPx,5,9);}if(blink){F('#f59e0b');R(74,-22+sagPx,6,6);R(-124,-18+sagPx,5,6);}
    }else if(v.cat==='bus'){
      ctx.translate(x,groundY-17);ctx.rotate(pitch);
      const drawPax=(wxS,cnt,yT)=>{for(let i=0;i<Math.min(busPassengers.length,cnt);i++){F(busPassengers[i].shirt);ctx.beginPath();ctx.arc(wxS+i*20,yT,5,0,Math.PI*2);ctx.fill();F('#fcd34d');ctx.beginPath();ctx.arc(wxS+i*20,yT-7,4,0,Math.PI*2);ctx.fill();}};
      if(v.id==='gold_coach'){
        const g=ctx.createLinearGradient(0,-94,0,2);g.addColorStop(0,'#fde047');g.addColorStop(.55,'#eab308');g.addColorStop(1,'#854d0e');F(g);roundRectPath(ctx,-144,-92,248,92,[12,24,5,5]);ctx.fill();
        F('#0f172a');roundRectPath(ctx,-138,-84,212,36,4);ctx.fill();roundRectPath(ctx,78,-84,24,42,[2,16,2,2]);ctx.fill();drawPax(-128,10,-54);
        F('#fef08a');R(96,-15,7,7);F(brk?'#ef4444':'#991b1b');R(-146,-18,4,10);drawWheel(-96,5,16,wheelRot);drawWheel(56,5,16,wheelRot);
      }else if(v.id==='white_volvo'){
        const g=ctx.createLinearGradient(0,-90,0,2);g.addColorStop(0,'#fff');g.addColorStop(1,'#cbd5e1');F(g);roundRectPath(ctx,-158,-90,268,90,[10,22,4,4]);ctx.fill();
        F('#94a3b8');roundRectPath(ctx,-60,-97,92,7,3);ctx.fill();F('#1e293b');roundRectPath(ctx,-150,-82,232,38,4);ctx.fill();drawPax(-140,11,-50);
        F('#fef08a');R(102,-14,7,7);F(brk?'#ef4444':'#991b1b');R(-160,-18,4,10);drawWheel(-122,5,15,wheelRot);drawWheel(-86,5,15,wheelRot);drawWheel(68,5,15,wheelRot);
      }else if(v.id==='blue_metro'){
        F('#0284c7');roundRectPath(ctx,-65,-86,110,10,5);ctx.fill();F('#f8fafc');roundRectPath(ctx,-134,-76,228,80,[8,12,4,4]);ctx.fill();F('#0284c7');R(-134,-18,228,22);
        F('#38bdf8');for(let wx=-126;wx<=36;wx+=34)R(wx,-68,28,36);drawPax(-118,9,-42);
        F('#0f172a');R(72,-70,20,34);F('#fef08a');R(86,-12,7,6);F(brk?'#ef4444':'#991b1b');R(-136,-16,4,10);drawWheel(-86,6,15,wheelRot);drawWheel(18,6,15,wheelRot);
      }else if(v.id==='green_mini'){
        F('#f8fafc');roundRectPath(ctx,-84,-70,148,70,[10,18,4,4]);ctx.fill();F('#059669');R(-84,-26,148,26);
        F('#38bdf8');for(let wx=-76;wx<=10;wx+=28){roundRectPath(ctx,wx,-60,22,24,3);ctx.fill();}drawPax(-70,5,-42);
        F('#fef08a');R(57,-12,6,6);F(brk?'#ef4444':'#991b1b');R(-86,-16,4,9);drawWheel(-50,5,14,wheelRot);drawWheel(30,5,14,wheelRot);
      }else if(v.id==='stbus'){
        F('#dc2626');roundRectPath(ctx,-126,-78,212,78,[4,6,3,3]);ctx.fill();F('#fef3c7');R(-126,-42,212,16);ctx.strokeStyle='#334155';ctx.lineWidth=2;ctx.strokeRect(-114,-90,170,12);
        F('#7dd3fc');for(let wx=-116;wx<=36;wx+=30)R(wx,-68,24,22);drawPax(-108,8,-50);
        F('#fef08a');R(78,-14,7,6);F(brk?'#ef4444':'#991b1b');R(-128,-16,4,10);drawWheel(-82,5,16,wheelRot);drawWheel(48,5,16,wheelRot);
      }else{
        F('#facc15');roundRectPath(ctx,-124,-74,176,74,[6,6,3,3]);ctx.fill();roundRectPath(ctx,50,-44,38,44,[2,10,3,3]);ctx.fill();
        F('#1e293b');R(-124,-36,176,4);R(-124,-18,176,4);F('#38bdf8');for(let wx=-114;wx<=14;wx+=26)R(wx,-64,20,22);drawPax(-106,7,-46);
        F('#fef08a');R(81,-14,7,6);F(brk?'#ef4444':'#991b1b');R(-126,-16,4,10);drawWheel(-82,5,15,wheelRot);drawWheel(62,5,15,wheelRot);
      }
      if(blink){F('#f59e0b');R(82,-22,6,6);R(-132,-22,5,6);}
    }else if(v.cat==='car'){
      ctx.translate(x,groundY-12);ctx.rotate(pitch);const isSuv=v.id==='scorpio'||v.id==='landcruiser'||v.id==='prado_gold',isSp=v.id==='yellow_gt';
      const cg=ctx.createLinearGradient(0,-44,0,4);cg.addColorStop(0,v.color);cg.addColorStop(1,isSp?'#ca8a04':(v.id==='landcruiser'?'#cbd5e1':'#1e293b'));F(cg);
      ctx.beginPath();if(isSuv){ctx.moveTo(-64,2);ctx.lineTo(-62,-44);ctx.lineTo(26,-44);ctx.lineTo(42,-21);ctx.lineTo(66,-16);ctx.lineTo(66,2);}else if(isSp){ctx.moveTo(-66,2);ctx.lineTo(-64,-14);ctx.lineTo(-28,-30);ctx.lineTo(14,-30);ctx.lineTo(48,-13);ctx.lineTo(68,-5);ctx.lineTo(68,2);}else{ctx.moveTo(-58,2);ctx.lineTo(-56,-16);ctx.lineTo(-32,-35);ctx.lineTo(20,-35);ctx.lineTo(42,-16);ctx.lineTo(60,-11);ctx.lineTo(60,2);}
      ctx.closePath();ctx.fill();ctx.strokeStyle='#334155';ctx.lineWidth=1.2;ctx.stroke();
      F(isSp?'#0f172a':'#7dd3fc');if(isSuv){roundRectPath(ctx,-52,-40,22,16,2);ctx.fill();roundRectPath(ctx,-24,-40,44,16,2);ctx.fill();}else{ctx.beginPath();ctx.moveTo(-26,isSp?-26:-31);ctx.lineTo(14,isSp?-26:-31);ctx.lineTo(35,-16);ctx.lineTo(-40,-16);ctx.closePath();ctx.fill();}
      F('#fef08a');R(56,-10,7,5);F(brk?'#ef4444':'#991b1b');R(-64,-11,5,6);if(blink){F('#f59e0b');R(56,-15,6,4);R(-64,-16,5,4);}
      drawWheel(-38,4,isSuv?14:11.5,wheelRot);drawWheel(38,4,isSuv?14:11.5,wheelRot);
    }else if(v.cat==='tractor'){
      ctx.translate(x,groundY-19);ctx.rotate(pitch);const cab=v.id==='johndeere'||v.id==='nh_heavy';
      ctx.save();ctx.translate(0,sagPx*.5);ctx.strokeStyle=v.id==='swaraj735'?'#fef3c7':(v.id==='nh3032'?'#f8fafc':v.color);ctx.lineWidth=8;ctx.beginPath();ctx.arc(-22,-4,28,Math.PI*1.05,Math.PI*1.95);ctx.stroke();
      if(cab){F('rgba(56,189,248,.4)');R(-38,-70,44,42);ctx.strokeStyle='#1e293b';ctx.lineWidth=2.5;ctx.strokeRect(-38,-70,44,42);F(v.color);roundRectPath(ctx,-44,-78,56,9,4);ctx.fill();}
      F('#1e293b');R(-16,-12,66,16);F(v.color);roundRectPath(ctx,-4,-38,56,26,4);ctx.fill();F(v.color2);R(0,-32,48,7);
      F('#334155');R(10,-72,5,36);F('#fef08a');R(48,-24,6,7);ctx.restore();
      const hub=v.id==='johndeere'?'#facc15':(v.id==='nh_heavy'?'#2563eb':v.color2);drawWheel(-22,0,cab?24:22,wheelRot,hub);drawWheel(38,8,cab?15:11,wheelRot*1.6,hub);
    }else if(v.cat==='bike'){
      ctx.translate(x,groundY-14);ctx.rotate(pitch);ctx.strokeStyle='#334155';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-6,-8);ctx.lineTo(-30,1);ctx.stroke();
      F(v.id==='cruiser'?'#e2e8f0':'#94a3b8');roundRectPath(ctx,-10,-22,20,17,4);ctx.fill();F(v.id==='naked_blk'?'#b45309':'#cbd5e1');roundRectPath(ctx,-36,-7,40,5,2);ctx.fill();
      ctx.strokeStyle=(v.id==='blue_r1'||v.id==='naked_blk')?'#eab308':'#cbd5e1';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(15,-36);ctx.lineTo(30,1);ctx.stroke();
      F(v.color);ctx.beginPath();ctx.ellipse(4,-27,15,8.5,-.18,0,Math.PI*2);ctx.fill();F('#0f172a');roundRectPath(ctx,-26,-26,22,7,3);ctx.fill();
      F('#fef08a');R(24,-33,5,6);F(brk?'#ef4444':'#991b1b');R(-30,-24,5,4);
      const lean=v.id==='blue_r1'?11:(v.id==='naked_blk'?6:2);
      if(playMode==='mission'){F('#f97316');roundRectPath(ctx,-24+lean*.4,-49,14,18,3);ctx.fill();F('#facc15');R(-23+lean*.4,-42,12,3);}
      ctx.strokeStyle='#1e293b';ctx.lineWidth=6;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-14,-23);ctx.lineTo(-2,-14);ctx.lineTo(-4,-3);ctx.stroke();
      ctx.strokeStyle=v.id==='blue_r1'?'#0284c7':'#334155';ctx.lineWidth=9;ctx.beginPath();ctx.moveTo(-14,-24);ctx.lineTo(-4+lean,-45);ctx.stroke();
      ctx.strokeStyle='#475569';ctx.lineWidth=4.5;ctx.beginPath();ctx.moveTo(-4+lean,-43);ctx.lineTo(15,-35);ctx.stroke();
      F('#f8fafc');ctx.beginPath();ctx.arc(-2+lean,-53,8.5,0,Math.PI*2);ctx.fill();F('#0f172a');R(1+lean,-56,7,4.5);
      drawWheel(-30,1,12.5,wheelRot,v.id.startsWith('splendor')?'#e2e8f0':'#475569',v.id==='blue_r1'?'#38bdf8':null);
      drawWheel(30,1,12.5,wheelRot,v.id.startsWith('splendor')?'#e2e8f0':'#475569',v.id==='blue_r1'?'#38bdf8':null);
    }
    ctx.restore();
  }

  selectNewVehicle(VEHICLES[0]);
  requestAnimationFrame(step);
})();
