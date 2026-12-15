/* Verbatim extracted MarineCheck audit engine from CEL_PO_Finder v3.11 */
export const MarineCheck = (function () {
  'use strict';

  /* ---------- Marine: words that name a Marine system, its equipment or its maker ----------
     id   = names it on its own (3 points)
     hint = points that way but needs support from the title, the supplier or other lines (2) */
  const MARINE = {
    '621101': { id: ['HULL REPAIR', 'SHELL PLATING', 'DOUBLER PLATE', 'STEEL RENEWAL', 'HULL INSPECTION', 'THICKNESS MEASUREMENT', 'THICKNESS GAUGING'], hint: ['HULL'] },
    '621102': { id: ['ANTIFOULING', 'ANTI FOULING', 'HULL COATING', 'TANK COATING', 'BALLAST TANK COATING', 'ICCP', 'SACRIFICIAL ANODE', 'HULL ANODE'], hint: ['ANODE', 'HEMPEL', 'JOTUN', 'INTERNATIONAL PAINT', 'SIGMA COATING'] },
    '621103': { id: ['HULL CLEANING', 'PROPELLER POLISH', 'PROPELLER POLISHING', 'UNDERWATER INSPECTION', 'DIVING SERVICE', 'DIVER'] },
    '621104': { id: ['SHELL DOOR', 'PILOT DOOR', 'BUNKER DOOR', 'GANGWAY DOOR', 'SHELL OPENING', 'PORTHOLE', 'SIDE SCUTTLE', 'DEADLIGHT'], hint: ['WINDOW GLASS', 'PORT GLASS'] },
    '621105': { id: ['STORM VALVE', 'SCUPPER', 'OVERBOARD VALVE', 'WINEL', 'SEA VALVE'] },
    '622101': { id: ['COMPRESSED AIR', 'AIR COMPRESSOR', 'AIR DRYER', 'REFRIGERATION DRYER', 'STARTING AIR', 'CONTROL AIR', 'WORKING AIR', 'AIR RECEIVER', 'AIR BOTTLE', 'SPERRE', 'ATLAS COPCO', 'AIR DRYER UNIT'] },
    '622102': { id: ['FUEL OIL', 'LUBE OIL', 'LUBRICATING OIL', 'PURIFIER', 'OIL SEPARATOR', 'BILGE SEPARATOR', 'OILY WATER SEPARATOR', 'OWS', 'WESTFALIA', 'HFO', 'MGO', 'MDO', 'FUEL INJECTION', 'BUNKER STATION'], hint: ['ALFA LAVAL', 'BUNKER', 'BILGE'] },
    '622103': { hint: ['COOLING WATER'], id: ['SEA WATER', 'SEAWATER', 'HT COOLING', 'LT COOLING', 'CENTRAL COOLER', 'SEA CHEST', 'PLATE COOLER', 'JACKET WATER'] },
    '622104': { id: ['LNG', 'SHORE POWER', 'SHORE CONNECTION', 'METHANOL', 'FUEL CELL'] },
    '622105': { id: ['STEAM BOILER', 'EXHAUST GAS BOILER', 'COMPOSITE BOILER', 'OIL FIRED BOILER', 'AUXILIARY BOILER', 'BOILER WATER', 'ECONOMIZER', 'THERMAL OIL', 'AALBORG', 'SAACKE', 'CALORIFIER', 'HOTWELL', 'FEED WATER PUMP', 'BOILER FEED'], hint: ['STEAM TRAP', 'CONDENSATE', 'BOILER'] },
    '622106': { id: ['WATER MAKER', 'WATERMAKER', 'REVERSE OSMOSIS', 'RO PLANT', 'RO MEMBRANE', 'FRESH WATER EVAPORATOR', 'FW EVAPORATOR', 'FRESH WATER GENERATOR', 'MINERALIZER', 'MINERALISER', 'REMINERALIZATION', 'UV STERILIZER', 'UV STERILISER', 'HYDROPHORE', 'CHLORINATION PLANT', 'POTABLE WATER TREATMENT', 'BUNKERING WATER'], hint: ['PRESSURE REDUCING STATION'] },
    '622201': { id: ['AWWTS', 'AWWPF', 'AWTS', 'WASTEWATER TREATMENT', 'WASTE WATER TREATMENT', 'BIOREACTOR', 'MBR', 'SCANSHIP', 'HAMANN', 'SLUDGE', 'BIO SLUDGE'] },
    '622202': { id: ['VACUUM UNIT', 'VACUUM COLLECTING', 'VACUUM COLLECTION', 'VACUUM SYSTEM', 'VACUUM GENERATOR', 'VACUUM TANK', 'BW VACUUM', 'GW VACUUM', 'EJECTOR', 'EJECTOR PUMP', 'SEWAGE', 'HOLDING TANK', 'GREY WATER TANK', 'BLACK WATER TANK', 'GW TANK', 'BW TANK'], hint: ['VACUUM PUMP', 'GREY WATER PUMP', 'GW PUMP'] },
    '622203': { id: ['CEMS', 'EGCS', 'EXHAUST GAS CLEANING', 'WASHWATER', 'WASH WATER TREATMENT', 'SCRUBBER TOWER', 'EXHAUST SCRUBBER', 'SOX SCRUBBER'], hint: ['SCRUBBER'] },
    '622204': { id: ['INCINERATOR', 'FOOD WASTE', 'FOOD WASTE SYSTEM', 'PULPER', 'DEWATERING', 'DEWATERING UNIT', 'FEEDING STATION', 'COMPACTOR', 'BALER', 'GLASS CRUSHER', 'CAN CRUSHER', 'WASTE SHREDDER', 'GLASS SHREDDER', 'BIODIGESTER', 'FOOD WASTE DRYER', 'SOMAT'], hint: ['MACERATOR', 'SHREDDER', 'DEHYDRATOR'] },
    '622205': { id: ['GARBAGE ROOM', 'MARPOL', 'RECYCLING CENTER', 'RECYCLING CENTRE'], hint: ['RECYCLING'] },
    '622301': { id: ['AC PLANT', 'A C PLANT', 'AIR CONDITIONING PLANT', 'CHILLED WATER', 'CHILLER PLANT', 'AC CHILLER', 'AC COMPRESSOR', 'YORK', 'TRANE', 'MCQUAY', 'SABROE'], hint: ['CHILLER', 'AIR CONDITIONING', 'CARRIER', 'R134A', 'R407C', 'R410A', 'R513A', 'REFRIGERANT'] },
    '622302': { id: ['HEATING COIL', 'PREHEATER', 'REHEATER', 'REHEAT COIL', 'CABIN HEATER'], hint: ['RADIATOR'] },
    '622303': { id: ['AHU', 'AIR HANDLING', 'AIR HANDLING UNIT', 'FAN COIL', 'FAN COIL UNIT', 'FCU', 'CABIN UNIT', 'VENTILATOR', 'SUPPLY FAN', 'FIRE DAMPER', 'BAG FILTER', 'POCKET FILTER', 'HEPA FILTER UNIT', 'VAV', 'AIR DIFFUSER', 'NOVENCO', 'HEINEN HOPMAN', 'HEINEN AND HOPMAN', 'VENTILATION SYSTEM', 'AIR CONDITIONING UNIT', 'AC UNIT'], hint: ['VENTILATION', 'EXHAUST FAN', 'DUCT', 'DUCTING', 'DUCT CLEANING', 'DIFFUSER', 'DAMPER', 'HALTON'] },
    '622304': { id: ['PROVISION COMPRESSOR', 'REFRIGERATION COMPRESSOR', 'REFRIGERATION PLANT', 'PROVISION PLANT', 'CONDENSING UNIT', 'BOCK COMPRESSOR'], hint: ['BITZER', 'COPELAND', 'R404A', 'R507'] },
    '622305': { id: ['PROVISION FREEZER', 'PROVISION FRIDGE', 'PROVISION COOLER', 'COLD ROOM', 'COLDROOM', 'COLD STORE', 'WALK IN', 'WALK IN FREEZER', 'WALK IN FRIDGE', 'WALK IN COOLER', 'WALK IN CHILLER', 'WALKIN', 'WAL IN', 'WALKING FRIDGE', 'WALKING FREEZER', 'PROVISION ROOM', 'PROVISION STORE', 'CHILL ROOM', 'FREEZER ROOM', 'MEAT ROOM', 'FISH ROOM', 'VEGETABLE ROOM', 'DAIRY ROOM', 'THAWING ROOM'] },
    '622401': { id: ['MAIN SWITCHBOARD', 'EMERGENCY SWITCHBOARD', 'MSB', 'ESB', 'HIGH VOLTAGE', 'HV SWITCHBOARD', 'HV BREAKER', 'MV SWITCHBOARD'] },
    '622402': { id: ['GSP', 'GROUP STARTER', 'DISTRIBUTION BOARD', 'DISTRIBUTION PANEL', 'SUB SWITCHBOARD', 'BUSBAR', 'POWER TRANSFORMER', 'MAIN TRANSFORMER', 'UPS SYSTEM', 'UPS BATTERY', 'UPS UNIT'], hint: ['TRANSFORMER'] },
    '622403': { id: ['IAS', 'ALARM MONITORING', 'ALARM AND MONITORING', 'KONGSBERG', 'VALMET', 'AUTOMATION SYSTEM', 'POWER MANAGEMENT SYSTEM', 'PMS SYSTEM', 'K CHIEF'], hint: ['AUTOMATION'] },
    '622404': { id: ['ALTERNATOR', 'EXCITER', 'DIESEL GENERATOR', 'MAIN GENERATOR', 'EMERGENCY GENERATOR', 'GENERATOR SET', 'GENSET'], hint: ['GENERATOR', 'AVR'] },
    '622405': { id: ['LIGHT FITTING', 'LIGHTING FIXTURE', 'LUMINAIRE', 'DOWNLIGHT', 'FLUORESCENT TUBE', 'FLUORESCENT LAMP', 'LED TUBE', 'LED BULB', 'LED LAMP', 'LED STRIP', 'LED PANEL', 'LED DRIVER', 'T8', 'T5', 'T8 TUBE', 'T5 TUBE', 'BALLAST', 'EMERGENCY LIGHT', 'EMERGENCY LIGHTING', 'DECK LIGHT', 'FLOOD LIGHT', 'FLOODLIGHT', 'SEARCH LIGHT', 'SEARCHLIGHT', 'LIGHT BULB'], hint: ['LIGHTING', 'FLUORESCENT', 'LAMP', 'BULB', 'LED', 'SPOTLIGHT', 'STARTER LAMP'] },
    '622406': { id: ['RADAR', 'ECDIS', 'GYRO', 'GYROCOMPASS', 'VHF', 'AIS', 'VSAT', 'SATCOM', 'GMDSS', 'EPIRB', 'SART', 'ECHO SOUNDER', 'SPEED LOG', 'AUTOPILOT', 'VDR', 'NAVTEX', 'FURUNO', 'SPERRY', 'ANSCHUTZ', 'SAM ELECTRONICS', 'NAVIGATION LIGHT', 'NAV LIGHT', 'PABX'], hint: ['GPS', 'ANTENNA', 'TELEPHONE SYSTEM', 'TELEPHONE EXCHANGE'] },
    '622407': { id: ['ELECTRICAL CONSUMABLE', 'ELECTRICAL CONSUMABLES', 'ELECTRICAL MATERIAL', 'ELECTRICAL MATERIALS', 'ELECTRICAL STOCK', 'ELECTRICAL SPARES', 'ELECTRICAL SUPPLIES', 'ELECTRIC CONSUMABLE', 'ELEC CONSUMABLE', 'ELEC CONSUMABLES'],
      hint: ['CIRCUIT BREAKER', 'MCB', 'RCD', 'RCBO', 'SOCKET OUTLET', 'WALL SOCKET', 'SHAVER SOCKET', 'JUNCTION BOX', 'CABLE GLAND', 'CABLE TRAY', 'LIGHT SWITCH', 'POWER SOCKET', 'ELECTRICAL OUTLET'] },
    '622408': { id: ['ELEVATOR', 'ESCALATOR', 'DUMBWAITER', 'DUMB WAITER', 'KONE', 'SCHINDLER', 'OTIS', 'THYSSEN', 'THYSSENKRUPP', 'TK ELEVATOR', 'LIFT CAR', 'LIFT DOOR', 'LIFT SHAFT', 'ELEV'], hint: ['LIFT'] },
    '622501': { id: ['MAIN ENGINE', 'DIESEL ENGINE', 'WARTSILA', 'MAN B W', 'MAN ENERGY', 'CYLINDER HEAD', 'CAMSHAFT', 'CRANKSHAFT', 'CYLINDER LINER', 'CONNECTING ROD', 'GOVERNOR', 'WOODWARD'], hint: ['PISTON RING', 'FUEL INJECTOR'] },
    '622502': { id: ['AUX ENGINE', 'AUXILIARY ENGINE', 'CATERPILLAR', 'CUMMINS', 'MTU', 'PERKINS'] },
    '622503': { id: ['TURBOCHARGER', 'TURBO CHARGER', 'NAPIER', 'ACCELLERON'], hint: ['TURBO'] },
    '622504': { id: ['GAS TURBINE', 'LM2500'] },
    '622601': { id: ['AZIPOD', 'PROPULSION POD', 'MERMAID POD', 'POD UNIT', 'PROPULSION MOTOR'] },
    '622602': { id: ['CYCLO', 'CYCLOCONVERTER', 'CYCLO CONVERTER', 'PROPULSION CONVERTER', 'PROPULSION DRIVE'] },
    '622603': { id: ['SHAFT SEAL', 'STERN TUBE', 'SHAFT BEARING', 'PROPELLER SHAFT', 'THRUST BEARING', 'LINE SHAFT', 'INTERMEDIATE SHAFT'] },
    '622604': { id: ['REDUCTION GEAR', 'OD BOX', 'MAIN GEARBOX', 'PROPULSION GEARBOX'] },
    '622605': { id: ['STEERING GEAR', 'RUDDER', 'STEERING PUMP', 'RUDDER STOCK'] },
    '622606': { id: ['STABILIZER', 'STABILISER', 'STABILIZER FIN', 'FIN STABILIZER'] },
    '622607': { id: ['THRUSTER', 'BOW THRUSTER', 'STERN THRUSTER', 'TUNNEL THRUSTER'] },
    '623101': { id: ['DECK EQUIPMENT', 'PALLET JACK', 'TANK TOOL', 'FORKLIFT', 'FORK LIFT', 'CROWN EQUIPMENT', 'ACCOMMODATION LADDER', 'PILOT LADDER', 'EMBARKATION LADDER'], hint: ['GANGWAY', 'BOLLARD'] },
    '623102': { id: ['MOORING', 'MOORING ROPE', 'MOORING LINE', 'WINCH', 'WINDLASS', 'HAWSER', 'CAPSTAN', 'ANCHOR CHAIN'], hint: ['ANCHOR'] },
    '623103': { id: ['DECK CRANE', 'PROVISION CRANE', 'STORE CRANE', 'STORES CRANE', 'HOSE CRANE', 'HIAB', 'PALFINGER'], hint: ['CRANE', 'CARGO'] },
    '623201': { id: ['SPRINKLER', 'HI FOG', 'HIFOG', 'HI PRESS FOG', 'MARIOFF', 'DRENCHER', 'CO2 SYSTEM', 'FIRE SUPPRESSION', 'FIRE EXTINGUISHING SYSTEM', 'WATER MIST', 'FIRE MAIN', 'FIRE PUMP', 'NOVEC', 'FM200', 'INERGEN', 'WET CHEMICAL', 'ANSUL', 'HOOD FIRE SUPPRESSION', 'FIRE HYDRANT'] },
    '623202': { id: ['SMOKE DETECTOR', 'HEAT DETECTOR', 'FIRE DETECTOR', 'FIRE ALARM', 'CALL POINT', 'FIRE DETECTION', 'FIRE PANEL', 'CONSILIUM', 'AUTRONICA', 'SALWICO', 'FLAME DETECTOR'], hint: ['DETECTOR'] },
    '623203': { id: ['FIRE EXTINGUISHER', 'EXTINGUISHER', 'FIRE HOSE', 'FIRE BLANKET', 'FIREMAN', 'FIREMANS OUTFIT', 'FIRE FIGHTER', 'FIREFIGHTER', 'BREATHING APPARATUS', 'SCBA', 'EEBD', 'FIRE AXE'] },
    '623204': { id: ['PAGA', 'PA GA', 'PUBLIC ADDRESS', 'GENERAL ALARM', 'TALKBACK', 'SOUND POWERED', 'PORTABLE RADIO', 'WALKIE TALKIE', 'UHF RADIO', 'EMERGENCY TELEPHONE'] },
    '623205': { id: ['DAVIT', 'LIFERAFT', 'LIFE RAFT', 'MARINE EVACUATION', 'RELEASE HOOK', 'LIFEJACKET', 'LIFE JACKET', 'LIFEBUOY', 'LIFE BUOY', 'IMMERSION SUIT', 'HRU', 'HYDROSTATIC RELEASE', 'VIKING LIFE', 'SURVITEC'] },
    '623206': { id: ['LIFEBOAT', 'RESCUE BOAT', 'FASSMER', 'HATECKE', 'SCHAT', 'NORSAFE', 'TENDER BOAT'], hint: ['TENDER'] },
    '623207': { id: ['FIRE DOOR', 'FIREDOOR', 'FIRE SCREEN DOOR', 'FSD', 'WTD', 'WATERTIGHT DOOR', 'WATER TIGHT DOOR', 'DRAFT STOP', 'DRAUGHT STOP', 'DOOR HOLDER MAGNET', 'FIRE DOOR HOLDER', 'DOOR MAGNET', 'HOLD BACK MAGNET', 'EXIT SIGN', 'LLL', 'LOW LOCATION LIGHTING', 'PHOTOLUMINESCENT', 'A60', 'A 60', 'B15', 'FIRE DIVISION', 'FIRE INSULATION'] },
    '623301': { id: ['X RAY', 'XRAY', 'METAL DETECTOR', 'WALK THROUGH DETECTOR', 'ACCESS CONTROL', 'TURNSTILE', 'BAGGAGE SCANNER', 'GANGWAY SECURITY'] },
    '623302': { id: ['SECURITY EQUIPMENT', 'HANDHELD DETECTOR', 'HANDCUFF', 'BINOCULAR', 'BODY CAMERA', 'BODY CAM'] },
    '623303': { id: ['CCTV', 'SURVEILLANCE', 'IP CAMERA', 'DOME CAMERA', 'NVR', 'DVR', 'HIKVISION', 'AXIS CAMERA'], hint: ['CAMERA'] },
  };

  /* ---------- Hotel: equipment and makers that make an order a Hotel Technical order ----------
     A line or title that names one of these is a hotel order, whatever else it lists. */
  const HOTEL = {
    '631101': ['WASHER EXTRACTOR', 'WASHING MACHINE', 'TUNNEL WASHER', 'BATCH WASHER', 'CBW', 'IRONER', 'FLATWORK', 'TUMBLE DRYER', 'LAUNDRY DRYER', 'DRYER DRUM', 'DRYING TUMBLER', 'LINEN', 'LINEN FOLDER', 'TOWEL FOLDER', 'LINEN FEEDER', 'SPREADER FEEDER', 'LINEN STACKER', 'JENSEN', 'KANNEGIESSER', 'LAVATEC', 'GIRBAU', 'MILNOR', 'LAPAUW', 'PELLERIN', 'CHICAGO DRYER', 'ELECTROLUX LAUNDRY', 'PRIMUS', 'IPSO', 'DANUBE', 'ELECTROLUX PROFESSIONAL', 'CALENDER', 'CHEST IRONER', 'LAUNDRY EQUIPMENT', 'LAUNDRY MACHINE'],
    '631102': ['DRY CLEANING', 'DRYCLEANING', 'GARMENT PRESS', 'SHIRT PRESS', 'TROUSER PRESS', 'FORM FINISHER', 'IRONING TABLE', 'IRONING BOARD', 'STEAM IRON', 'SPOTTING', 'VEIT', 'UNION DRY', 'PRESSING', 'TUNNEL FINISHER'],
    '631103': ['LAUNDRETTE', 'LAUNDERETTE', 'LAUNDROMAT', 'SELF SERVICE LAUNDRY', 'GUEST LAUNDRY', 'CREW LAUNDRY', 'SPEED QUEEN', 'COIN OPERATED'],
    '631201': ['COMBI', 'COMBI OVEN', 'OVEN', 'CONVECTION', 'STEAMER', 'STEAM GENERATOR', 'BRATT', 'BRATT PAN', 'TILTING PAN', 'TILTING KETTLE', 'BOILING PAN', 'STEAM KETTLE', 'KETTLE', 'FRYER', 'DEEP FRYER', 'GRIDDLE', 'SALAMANDER', 'INDUCTION', 'CHARGRILL', 'GRILL', 'PLANCHA', 'BRAISING PAN', 'PASTA COOKER', 'RICE COOKER', 'COOKER', 'HOB', 'COOKING RANGE', 'EGG BOILER', 'MILK BOILER', 'TURBOCHEF', 'TURBO CHEF', 'OVEN LAMP', 'OVEN LIGHT', 'OVEN BULB', 'WOK', 'TEPPANYAKI', 'PIZZA OVEN', 'BLAST CHILLER', 'BLAST FREEZER', 'HOT CUPBOARD', 'BAIN MARIE', 'SLICER', 'MEAT SLICER', 'VEGETABLE CUTTER', 'POTATO PEELER', 'DOUGH', 'DOUGH MIXER', 'PROOFER', 'MIXER', 'PLANETARY MIXER', 'MINCER', 'MEAT MINCER', 'BONE SAW', 'VACUUM PACKER', 'VACUUM PACKING', 'SOUS VIDE', 'THERMOMIX', 'BAKERY', 'BAKERY OVEN', 'DECK OVEN', 'ROTARY OVEN', 'ALTO SHAAM', 'ALTOSHAAM', 'COOK AND HOLD', 'RONDO', 'DOUGH SHEETER', 'MEAT SAW', 'MEATSAW', 'TILTINGKETTLE', 'TILTING SKILLET', 'ELRO', 'LOIPART', 'SOUPPER', 'HATCO', 'VULCAN', 'GARLAND', 'CLEVELAND', 'RATIONAL', 'MKN', 'ELOMA', 'CONVOTHERM', 'FRIMA', 'PALUX', 'ANGELO PO', 'METOS', 'ROBOT COUPE', 'SANTOS', 'BERKEL', 'IRINOX', 'HOBART', 'MARENO', 'ELECTROLUX PROFESSIONAL', 'ALI GROUP', 'JUNOX', 'MIBRASA', 'JOSPER', 'WINSTON', 'GALLEY EQUIPMENT', 'KITCHEN EQUIPMENT', 'HOOD FILTER', 'GREASE FILTER', 'BAFFLE FILTER'],
    '631202': ['BAR EQUIPMENT', 'BEER', 'DRAUGHT', 'DRAFT BEER', 'TAP TOWER', 'BEER TAP', 'BEER COOLER', 'PYTHON', 'BEVERAGE DISPENSER', 'SODA GUN', 'BAR GUN', 'POST MIX', 'POSTMIX', 'CARBONATOR', 'COCKTAIL', 'BLENDER', 'JUICER', 'ESPRESSO', 'COFFEE MACHINE', 'COFFEE GRINDER', 'BOTTLE COOLER', 'BACK BAR', 'BACKBAR', 'LANCER', 'CORNELIUS', 'LA MARZOCCO', 'VITAMIX', 'FRANKE', 'SCHAERER', 'WMF', 'NESPRESSO', 'WINE CHILLER', 'WINE DISPENSER', 'ENOMATIC', 'GLASS CHILLER', 'SOFT SERVE', 'ICE CREAM MACHINE', 'TAYLOR', 'CARPIGIANI', 'GELATO', 'FROZEN DRINK', 'SLUSH'],
    '631203': ['ELECTROLUX PROFESSIONAL', 'HOBART', 'STAND ALONE FRIDGE', 'STAND ALONE FREEZER', 'REACH IN', 'REACH IN FRIDGE', 'REACH IN FREEZER', 'UPRIGHT FRIDGE', 'UPRIGHT FREEZER', 'CHEST FREEZER', 'DISPLAY FRIDGE', 'DISPLAY COOLER', 'DISPLAY CABINET', 'WINE COOLER', 'WINE FRIDGE', 'UNDERCOUNTER FRIDGE', 'UNDER COUNTER FRIDGE', 'REFRIGERATED COUNTER', 'SALADETTE', 'PREP TABLE', 'TRAULSEN', 'FOSTER', 'LIEBHERR', 'TRUE REFRIGERATION', 'GRAM', 'FRIDGE', 'FREEZER', 'REFRIGERATOR', 'CHILLER CABINET'],
    '631204': ['FRANKE', 'ICE MACHINE', 'ICE CUBE MACHINE', 'ICE WATER DISPENSER', 'ICE WATER DISPENCER', 'ICE MAKER', 'ICEMAKER', 'ICE FLAKER', 'FLAKER', 'ICE CUBER', 'CUBER', 'ICE BIN', 'ICE DISPENSER', 'SCOTSMAN', 'HOSHIZAKI', 'MANITOWOC', 'BREMA', 'ICE O MATIC', 'PANTRY', 'TOASTER', 'WATER BOILER', 'HOT WATER DISPENSER', 'WATER DISPENSER', 'COFFEE BREWER', 'BREWER', 'BUNN', 'MARCO', 'EVERPURE', 'JUICE DISPENSER', 'CONVEYOR TOASTER', 'WAFFLE'],
    '631205': ['ELECTROLUX PROFESSIONAL', 'HOBART', 'CATERING', 'HEATED TROLLEY', 'BANQUET', 'CHAFING', 'FOOD WARMER', 'PLATE WARMER', 'HEATED CABINET', 'BUFFET', 'SNEEZE GUARD', 'CARVING STATION', 'HOT WELL', 'COLD WELL', 'SOUP WARMER', 'HOLDING CABINET', 'HEAT LAMP', 'FOOD HEAT LAMP', 'TROLLEY', 'WARMER', 'BUFFET COUNTER'],
    '631206': ['MAIN DISHWASHER', 'DISHWASHER', 'DISH WASHER', 'DISHWASHING', 'DISHWASH', 'DISH WASH', 'DW', 'WAREWASHER', 'WARE WASHER', 'WAREWASH', 'FLIGHT TYPE', 'FLIGHT DISHWASHER', 'RACK CONVEYOR', 'RACK TYPE', 'CONVEYOR DISHWASHER', 'BELT DISHWASHER', 'POT WASHER', 'POTWASHER', 'POT WASH', 'POTWASH', 'UTENSIL WASHER', 'TRAY WASHER', 'MEIKO', 'M IQ', 'MIQ', 'K TRONIC', 'UPSTER', 'M ICLEAN', 'FTP', 'FTN', 'FTNI', 'FT1', 'AMX', 'PROFI', 'WEXIODISK', 'COMENDA', 'JACKSON', 'CHAMPION', 'INSINGER', 'HOBART', 'ELECTROLUX PROFESSIONAL', 'WASH ARM', 'RINSE ARM', 'WASH PUMP', 'RINSE PUMP', 'BOOSTER HEATER', 'DRYING ZONE', 'WASH TANK', 'RINSE AID', 'DW CURTAIN', 'WASH CURTAIN', 'TANK CURTAIN', 'SILICON CURTAIN', 'DISWASH', 'DISWASHER', 'WASHPUMP', 'U DISHWASHER', 'FINGER BELT'],
    '631207': ['UNDERCOUNTER DISHWASHER', 'UNDER COUNTER DISHWASHER', 'GLASSWASHER', 'GLASS WASHER', 'GLASSWASH', 'GLASS WASH', 'WINTERHALTER', 'HOOD TYPE DISHWASHER', 'HOOD DISHWASHER', 'PASS THROUGH DISHWASHER', 'PT M', 'UC M', 'UC L', 'UC XL', 'MEIKO', 'HOBART'],
    '631301': ['SHOWER DRAIN', 'FLOOR DRAIN', 'GREASE TRAP', 'GREASE SEPARATOR', 'GREASE INTERCEPTOR', 'GULLY', 'BASIN DRAIN'],
    '631302': ['VACUUM TOILET', 'TOILET', 'TOILET BOWL', 'TOILET SEAT', 'URINAL', 'FLUSH VALVE', 'DISCHARGE VALVE', 'FLUSH BUTTON', 'VACUUM INTERFACE', 'INTERFACE VALVE', 'JETS TOILET', 'EVAC TOILET', 'WC', 'BIDET', 'SANIFLO', 'TOILET MACERATOR'],
    '631303': ['SHOWER', 'SHOWER HEAD', 'SHOWER HOSE', 'SHOWER MIXER', 'SHOWER VALVE', 'HAND SHOWER', 'SHOWER CABIN', 'SHOWER PANEL', 'THERMOSTATIC MIXER', 'MIXING VALVE', 'MIXER TAP', 'TMV', 'FAUCET', 'PRE RINSE', 'LAVATORY', 'AERATOR', 'SINK WASTE', 'BASIN MIXER', 'WASH BASIN', 'BASIN', 'SINK', 'TAP', 'HANSGROHE', 'GROHE', 'HANSA', 'ORAS', 'KWC', 'DAMIXA', 'VOLA', 'GEBERIT', 'BATH TUB', 'BATHTUB'],
    '631401': ['TV', 'TELEVISION', 'LED TV', 'SMART TV', 'SET TOP BOX', 'STB', 'TV MOUNT', 'TV BRACKET', 'IPTV', 'HOSPITALITY TV', 'TV REMOTE'],
    '631402': ['DOOR LOCK', 'LOCK CASE', 'LOCKSET', 'CARD READER', 'KEY CARD', 'KEYCARD', 'RFID LOCK', 'DOOR CLOSER', 'DOOR HINGE', 'DOOR HANDLE', 'LEVER HANDLE', 'CYLINDER LOCK', 'DOOR STOPPER', 'BALCONY DOOR', 'CABIN DOOR', 'STATEROOM DOOR', 'SLIDING DOOR', 'AUTOMATIC DOOR', 'VINGCARD', 'ASSA', 'ABLOY', 'ASSA ABLOY', 'SAFLOK', 'DORMAKABA', 'KABA', 'ONITY', 'DORMA', 'GEZE', 'RECORD DOOR', 'BESAM'],
    '631403': ['SAFE', 'SAFE BOX', 'SAFEBOX', 'ELSAFE', 'IN ROOM SAFE', 'CABIN SAFE', 'GUEST SAFE'],
    '631404': ['MINIBAR', 'MINI BAR', 'MINI FRIDGE', 'MINIFRIDGE', 'DOMETIC MINIBAR', 'BARTECH', 'ABSORPTION FRIDGE'],
    '631501': ['POOL', 'SWIMMING POOL', 'POOL PUMP', 'AUTODOS', 'PALINTEST', 'POOL TEST', 'POOLTEST', 'POOL LIFT', 'SAND FILTER', 'CHLORINATOR', 'PH CONTROLLER', 'POOL HEATER', 'POOL COVER', 'POOL LADDER', 'SKIMMER', 'HAYWARD', 'PENTAIR', 'POOL CHEMICAL', 'POOL FILTER'],
    '631502': ['JACUZZI', 'JACUZZIE', 'WHIRLPOOL', 'HOT TUB', 'HOTTUB', 'SPA POOL', 'WHIRLPOOL BATH'],
    '631503': ['WATER SLIDE', 'WATERSLIDE', 'AQUA PARK', 'AQUAPARK', 'WATER PARK', 'FLOWRIDER', 'SURF SIMULATOR', 'SPLASH PAD', 'SPRAY PARK', 'WATER FEATURE', 'WATER ATTRACTION', 'WHITEWATER', 'PROSLIDE', 'WIEGAND', 'AQUA POOL', 'SPLASHAWAY', 'PERFECT STORM'],
    '631504': ['SAUNA', 'STEAM ROOM', 'HAMMAM', 'THALASSO', 'HYDROTHERAPY', 'EXPERIENCE SHOWER', 'SNOW ROOM', 'SALT ROOM', 'HEATED LOUNGER', 'KLAFS', 'TYLO'],
    '631601': ['SPORTS EQUIPMENT', 'SPORTS COURT', 'BASKETBALL', 'TABLE TENNIS', 'PING PONG', 'MINI GOLF', 'GOLF', 'JOGGING TRACK', 'CLIMBING WALL', 'ROCK WALL', 'ZIP LINE', 'ZIPLINE', 'PICKLEBALL', 'SHUFFLEBOARD', 'BOWLING', 'ICE RINK', 'LASER TAG', 'BUMPER CAR', 'CAROUSEL', 'ARCADE'],
    '631602': ['GYM EQUIPMENT', 'FITNESS EQUIPMENT', 'TREADMILL', 'ELLIPTICAL', 'CROSS TRAINER', 'ROWING MACHINE', 'SPIN BIKE', 'SPINNING BIKE', 'EXERCISE BIKE', 'DUMBBELL', 'WEIGHT STACK', 'TECHNOGYM', 'LIFE FITNESS', 'PRECOR', 'CYBEX', 'CONCEPT2', 'KEISER'],
    '631603': ['STAGE LIFT', 'STAGE LIGHTING', 'THEATRE LIGHTING', 'FLY BAR', 'FLYBAR', 'MOVING HEAD', 'DMX', 'FOLLOW SPOT', 'PROJECTOR', 'LED WALL', 'VIDEO WALL', 'MIXING DESK', 'MICROPHONE', 'SHURE', 'CHAUVET', 'WAAGNER', 'KARAOKE', 'AUDIO VISUAL', 'SOUND SYSTEM', 'DJ BOOTH', 'TURNTABLE', 'STAGE'],
    '631701': ['PEST', 'INSECT', 'FLY TRAP', 'FLY KILLER', 'INSECTOCUTOR', 'RODENT', 'RAT TRAP', 'MOUSE TRAP', 'COCKROACH', 'GLUE BOARD', 'GLUEBOARD', 'FLY SPOT', 'IPM', 'BIOGEL', 'UV TRAP', 'BAIT STATION'],
    '631702': ['LEGIONELLA', 'PUBLIC HEALTH', 'USPH', 'VSP', 'SANITATION', 'WATER SAMPLING', 'ATP TEST', 'HALOGEN TEST', 'DPD', 'TEST KIT', 'DATA LOGGER'],
  };

  /* Where something is, not what it is. They don't make an order Hotel, but they stop a weak Marine
     hint from counting ("GALLEY DUCT" is not enough to call it a Marine order; "GALLEY AHU" still is). */
  const LOCATION = ['GALLEY', 'KITCHEN', 'CABIN', 'STATEROOM', 'SUITE', 'CREW MESS', 'MESS', 'BAR', 'RESTAURANT', 'DINING', 'LAUNDRY', 'MAIN LAUNDRY', 'SPA', 'POOL DECK', 'LIDO', 'HOUSEKEEPING',
    'PUBLIC AREA', 'PUBLIC TOILET', 'CORRIDOR', 'PROMENADE', 'LOUNGE', 'CASINO', 'BUTCHER', 'PASTRY', 'SCULLERY', 'DISHWASH AREA', 'HOTEL', 'THEATRE', 'THEATER', 'GYM', 'FITNESS', 'NIGHTCLUB', 'DISCO'];

  /* Parts and services every machine has: they never count for any account. Listed so they are
     read as a whole ("AIR FILTER" is not the start of "AIR HANDLING"). */
  const GENERIC = ['PUMP', 'MOTOR', 'FAN', 'FAN MOTOR', 'FAN BLADE', 'IMPELLER', 'HEATER', 'HEATING', 'HEATING ELEMENT', 'ELEMENT', 'VALVE', 'SOLENOID', 'SOLENOID VALVE', 'CHECK VALVE', 'BALL VALVE',
    'GATE VALVE', 'BUTTERFLY VALVE', 'NON RETURN VALVE', 'SAFETY VALVE', 'SENSOR', 'TEMPERATURE SENSOR', 'LEVEL SENSOR', 'PRESSURE SENSOR', 'PRESSURE TRANSMITTER', 'TRANSMITTER', 'PT100', 'THERMOSTAT', 'THERMOMETER',
    'GAUGE', 'PRESSURE GAUGE', 'MANOMETER', 'SWITCH', 'FLOAT SWITCH', 'LEVEL SWITCH', 'PRESSURE SWITCH', 'MICRO SWITCH', 'MICROSWITCH', 'DOOR SWITCH', 'LIMIT SWITCH', 'CONTACTOR', 'RELAY', 'TIMER', 'FUSE', 'FUSE HOLDER',
    'TERMINAL', 'TERMINAL BLOCK', 'CABLE', 'WIRE', 'CABLE TIE', 'PLUG', 'CONNECTOR', 'CAPACITOR', 'RESISTOR', 'PCB', 'CIRCUIT BOARD', 'CONTROL BOARD', 'CONTROLLER', 'DISPLAY', 'TOUCH PANEL', 'HMI', 'PLC', 'INVERTER', 'VFD', 'FREQUENCY CONVERTER',
    'CONTROL TRANSFORMER', 'POWER SUPPLY', 'BATTERY', 'BEARING', 'SEAL', 'SEAL KIT', 'MECHANICAL SEAL', 'GASKET', 'O RING', 'ORING', 'V BELT', 'BELT', 'CHAIN', 'SPROCKET', 'GEAR', 'GEAR MOTOR', 'GEARBOX', 'SHAFT', 'COUPLING', 'BUSH', 'SPRING',
    'FILTER', 'AIR FILTER', 'OIL FILTER', 'WATER FILTER', 'FILTER CARTRIDGE', 'CARTRIDGE', 'STRAINER', 'NOZZLE', 'HOSE', 'PIPE', 'PIPING', 'TUBE', 'FITTING', 'ELBOW', 'FLANGE', 'BOLT', 'NUT', 'SCREW', 'WASHER RING', 'CLAMP', 'BRACKET',
    'HINGE', 'HANDLE', 'KNOB', 'COVER', 'PANEL', 'GLASS', 'MEMBRANE', 'COMPRESSOR', 'CONDENSER', 'EVAPORATOR', 'EXPANSION VALVE', 'DRIER', 'FILTER DRIER', 'DEFROST', 'HEAT EXCHANGER', 'COIL', 'STEAM', 'STEAM VALVE', 'AIR', 'WATER',
    'INDICATOR LAMP', 'INDICATOR LIGHT', 'PILOT LAMP', 'PILOT LIGHT', 'SIGNAL LAMP', 'LED INDICATOR', 'UV LAMP', 'UV TUBE', 'TEST LAMP', 'WORK LIGHT', 'TORCH', 'FLASHLIGHT', 'FLASH LIGHT', 'HEAD LAMP', 'HEADLAMP',
    'SPARE', 'SPARES', 'SPARE PART', 'PARTS', 'KIT', 'REPAIR', 'REPAIR KIT', 'SERVICE', 'SERVICE KIT', 'MAINTENANCE', 'INSPECTION', 'TECHNICIAN', 'ATTENDANCE', 'LABOUR', 'LABOR', 'CONSUMABLE', 'CONSUMABLES', 'TOOL', 'TOOLS',
    'FREIGHT', 'DELIVERY', 'SHIPPING', 'HANDLING', 'CUSTOMS', 'GENERAL USE', 'STOCK', 'MATERIAL', 'MATERIALS', 'SUPPLIES', 'MISC', 'VARIOUS', 'DRAIN', 'DRAIN PUMP', 'CIRCULATION PUMP', 'DOSING PUMP', 'CHEMICAL', 'DETERGENT',
    'CLEANING', 'DESCALING', 'LUBRICANT', 'GREASE', 'OIL', 'PAINT', 'PRIMER', 'THINNER', 'SEALANT', 'SILICONE', 'ADHESIVE', 'TAPE', 'INSULATION', 'MULTIMETER', 'CLAMP METER', 'MEGGER'];

  /* Phrases that contain a listed word but mean something else: they count for nothing. */
  const NEUTRAL = ['FAIL SAFE', 'LOCK NUT', 'LOCK WASHER', 'FLAT WASHER', 'SPRING WASHER', 'PLAIN WASHER', 'SEALING WASHER', 'COPPER WASHER', 'ANCHOR BOLT', 'WALL ANCHOR', 'ANCHOR PLUG', 'FLOOR SCRUBBER',
    'BOILER SUIT', 'COFFEE POD', 'TEA POD', 'GARBAGE BAG', 'GARBAGE BIN', 'WASTE BIN', 'RECYCLING BIN', 'RECYCLE BIN', 'TRASH BIN', 'SAFETY SHOES', 'SAFETY GLASSES', 'SAFETY SHOE', 'FIRE RESISTANT GLOVE',
    'DRAWER SLIDE', 'SLIDE RAIL', 'GRAB BAR', 'TOWEL BAR', 'FLAT BAR', 'ROUND BAR', 'PANIC BAR', 'CROSS BAR', 'SPREADER BAR', 'BAR STOOL', 'GLASS TUMBLER', 'OZONE GENERATOR', 'ALLEN KEY', 'HEX KEY', 'DUCT TAPE',
    'TAIL LIFT', 'CHAIN HOIST', 'CHAR BOILER', 'CHARBROILER', 'RADAR DOOR', 'DOOR RADAR', 'RADAR MOVEMENT', 'RADAR SENSOR', 'RADAR DETECTOR', 'SLIDING RADAR', 'SLIDNG RADAR', 'FLOOR CARE', 'ROLLER SCRUBBER', 'DRINKING FOUNTAIN', 'WATER FOUNTAIN', 'D FOUNTAIN', 'ICE FOUNTAIN', 'CHOCOLATE FOUNTAIN', 'INDUCTION MOTOR', 'HEAT SINK', 'HEATSINK', 'NEW YORK', 'POT SCRUBBER', 'SCRUBBER PAD', 'SCRUB PAD', 'FOOD WASTE BIN', 'WALK IN WARDROBE', 'WALK IN CLOSET', 'AROMA DIFFUSER', 'SCENT DIFFUSER', 'OIL DIFFUSER', 'LIFT TABLE', 'LIFTING TABLE', 'TRAY LIFT', 'PLATE LIFT', 'FIREMAN SWITCH', 'VOLTAGE STABILIZER', 'STAINLESS STEEL PLATE', 'PAPER SHREDDER', 'DOCUMENT SHREDDER', 'FOOD DEHYDRATOR', 'HAIR DRYER', 'SCISSOR LIFT', 'HAND PALLET', 'EYE WASH', 'AC MOTOR', 'DC MOTOR', 'AC DRIVE', 'SINGLE STAGE', 'TWO STAGE', 'MULTI STAGE'];

  /* Suppliers. Ambiguous ones (EVAC, JETS, HALTON, DANFOSS, SCHNEIDER, SIEMENS, ABB, GRUNDFOS, chandlers) are on neither list. */
  const HOTEL_SUPPLIERS = ['MEIKO', 'HOBART', 'WINTERHALTER', 'RATIONAL', 'ELECTROLUX PROFESSIONAL', 'JENSEN', 'KANNEGIESSER', 'LAVATEC', 'GIRBAU', 'MILNOR', 'LAPAUW', 'MKN', 'ELOMA', 'CONVOTHERM', 'FRIMA', 'METOS', 'MARENO',
    'ALI GROUP', 'MANITOWOC', 'SCOTSMAN', 'HOSHIZAKI', 'BREMA', 'FRANKE', 'LANCER', 'CORNELIUS', 'TAYLOR', 'CARPIGIANI', 'ROBOT COUPE', 'SANTOS', 'BERKEL', 'IRINOX', 'WEXIODISK', 'COMENDA', 'ASSA ABLOY', 'VINGCARD',
    'DORMAKABA', 'SAFLOK', 'ONITY', 'ELSAFE', 'BARTECH', 'TECHNOGYM', 'LIFE FITNESS', 'PRECOR', 'HAYWARD', 'PENTAIR', 'WHITEWATER', 'PROSLIDE', 'HANSGROHE', 'GROHE', 'TRAULSEN', 'FOSTER REFRIGERATOR', 'LIEBHERR',
    'SCHAERER', 'LA MARZOCCO', 'KLAFS', 'VEIT', 'UNION DRY', 'ANGELO PO', 'PALUX', 'JUNOX', 'ECOLAB', 'DIVERSEY', 'WAAGNER', 'CHAUVET', 'PARTS TOWN', 'OEM LAUNDRY PARTS', 'COMMERCIAL LAUNDRY INNOVATORS', 'STEINER ATLANTIC', 'UNISOURCE MARKETING', 'ELRO WERKE', 'LOIPART', 'WIEGAND', 'TAYLOR ULTIMATE', 'SUPREME HOTEL', 'GENERAL HOTEL', 'MEIKO USA', 'HOBART GMBH', 'SPEED QUEEN', 'ALLIANCE LAUNDRY', 'COMMERCIAL BEVERAGE'];
  const MARINE_SUPPLIERS = ['WARTSILA', 'MAN ENERGY', 'MAN DIESEL', 'CATERPILLAR', 'MTU', 'ROLLS ROYCE', 'KONGSBERG', 'ALFA LAVAL', 'GEA WESTFALIA', 'WESTFALIA', 'MARIOFF', 'VIKING LIFE', 'SURVITEC', 'FASSMER', 'HATECKE',
    'SCHAT', 'PALFINGER', 'NORSAFE', 'KONE', 'SCHINDLER', 'OTIS', 'TK ELEVATOR', 'THYSSENKRUPP', 'HEINEN', 'NOVENCO', 'YORK', 'JOHNSON CONTROLS', 'TRANE', 'BITZER', 'SABROE', 'CONSILIUM', 'AUTRONICA', 'SALWICO',
    'HEMPEL', 'JOTUN', 'INTERNATIONAL PAINT', 'AKZO', 'SPERRE', 'ATLAS COPCO', 'AALBORG', 'SAACKE', 'HAMANN', 'SCANSHIP', 'YARA MARINE', 'ECOSPRAY', 'NAPIER', 'ACCELLERON', 'KAMEWA', 'SCHOTTEL', 'WOODWARD',
    'SAM ELECTRONICS', 'ANSCHUTZ', 'SPERRY', 'FURUNO', 'JRC', 'COBHAM', 'KVH', 'MARLINK', 'ULSTEIN', 'HYUNDAI MARINE', 'STADT', 'HIKVISION', 'AXIS COMMUNICATIONS', 'TYCO FIRE', 'ANSUL', 'MINIMAX', 'GLOBAL MARITIME', 'CROWN EQUIPMENT'];

  /* Requisitioner or department text, where the export has it. Support only. */
  const HOTEL_ROLES = /\b(AMM|ACCOMMODATION|ACCOM|HOTEL|HOUSEKEEP|GALLEY|CHEF|F&B|FOOD AND BEVERAGE|LAUNDRY|HTM|HOTEL TECH)/i;
  const MARINE_ROLES = /\b(CHIEF ENG|STAFF CHIEF|1ST ENG|2ND ENG|3RD ENG|FIRST ENG|SECOND ENG|ENGINE|ETO|ELECTRO TECH|MOTORMAN|OILER|FITTER|BOSUN|DECK|NAVIGAT|STAFF CAPTAIN|SAFETY OFFICER|ENVIRONMENTAL OFFICER|HVAC|REFRIGERATION ENG)/i;

  /* ---------- the title coding: !SHIP:DEPT:SUB:ACCOUNT:text (Royal), e.g. "!OA:TGS:ELE:631201:COMBI OVENS LIGHT" ----------
     TGS = Hotel Technical (the hotel maintenance team). REF = Refrigeration, ELE = Electrical: Marine departments
     when TGS is absent (under TGS, ELE is the hotel electrician). HSK/HSKP = Housekeeping (hotel operations). */
  const DEPT_HOTEL = new Set(['TGS', 'TSG', 'OATGS', 'RWF', 'RFW', 'LDR', 'SAN', 'HTM']);
  const DEPT_MARINE = { REF: ['Refrigeration department order', 'a Refrigeration and HVAC account (6223xx)'], ELE: ['Electrical department order', 'an Electrical account (6224xx)'], ENG: ['Engine department order', 'a Marine Technical account'], DCK: ['Deck department order', 'a Deck or Safety account (623xxx)'], ETO: ['Electrical department order', 'an Electrical account (6224xx)'] };
  const DEPT_OPERATING = new Set(['HSK', 'HSKP', 'F&B', 'FNB', 'FB', 'CAS', 'MED', 'ENT', 'SPA', 'IT', 'GSD', 'ADM']);
  const OPS_NAME = {"F&B": "F&B (food and beverage)", "FNB": "F&B (food and beverage)", "FB": "F&B (food and beverage)", "HSK": "Housekeeping", "HSKP": "Housekeeping", "IT": "IT", "CAS": "Casino", "MED": "Medical", "ENT": "Entertainment", "SPA": "Spa", "GSD": "Guest services", "ADM": "Administration"};
  const DEPT_REFURB = new Set(['RFBP', 'RFB', 'REFURB']);
  const DEPT_PEST = new Set(['IPM', 'LNS', 'LNSP']);       // pest control: Hotel Technical (631701)
  /* The coded block at the start of a Royal title: "!OA:TGS:ELE:631201:", also with typos ("!TGS;ELE:", "!OA REF:").
     The first department tag decides who ordered: under TGS, ELE / REF / CHE are trades of the hotel team;
     with no TGS, the first of REF, ELE, ENG, DCK is a Marine department; F&B, HSK... are hotel operations. */
  /* Celebrity titles carry the AMOS code instead: department (2 digits) and PMS letter, e.g. "BY:TGSC 40DD26= ..." or "40X= ...".
     TGSC (or TSGC, TGS) = Hotel Technical. X = a hotel operations purchase (hotel ops put X in the title), whoever raised it.
     Department 40 or 22 = the Accommodations Maintenance Manager (Hotel Technical); 10-12 deck, safety, navigation; 20 staff chief
     engineer; 21 HVAC; 30, 31, 70 electrical; 90 environmental: Marine departments when TGSC is absent; 50 medical, 80 slots: operations. */
  const CEL_DEPT = { '22': 'hotel', '40': 'hotel', '10': 'DCK', '11': 'DCK', '12': 'DCK', '20': 'ENG', '21': 'REF', '30': 'ELE', '31': 'ELE', '70': 'ELE', '90': 'ENV', '50': 'MED', '80': 'CAS' };
  const CEL_MARINE = { DCK: ['Deck, safety or navigation department order', 'a Deck or Safety account (623xxx)'], ENG: ['Engine department order', 'a Marine Technical account'],
    REF: ['HVAC department order', 'a Refrigeration and HVAC account (6223xx)'], ELE: ['Electrical department order', 'an Electrical account (6224xx)'], ENV: ['Environmental department order', 'a waste or environmental account (6222xx)'] };
  function parseTitleCel(title) {
    const t = String(title || '').toUpperCase();
    const out = { tags: [], acct: '', dept: '', hotel: false, marine: null, operating: false, refurb: false, coded: false, style: 'cel' };
    const tgs = /(?:^|[^A-Z])(TGSC|TSGC|TGS|TSG)(?![A-Z])/.exec(t);
    const code = /(?<!\d)(\d{2})\s*(DD|[PUSDJCX])(?:\d{4}|\d{2})?(?=[=\-\s:@]|$)/.exec(t);
    const acct = /(?<!\d)(6\d{5})(?!\d)/.exec(t);
    if (acct) out.acct = acct[1];
    if (tgs) out.tags.push(tgs[1]);
    if (code) out.tags.push(code[1] + code[2]);
    out.coded = !!(tgs || code);
    if (!out.coded) return out;
    const d = code ? CEL_DEPT[code[1]] || '' : '', pms = code ? code[2] : '';
    out.dept = code ? code[1] + pms : (tgs ? tgs[1] : '');
    if (pms === 'X') { out.operating = true; out.opsName = 'hotel operations'; return out; }      // hotel ops put X in the title
    out.hotel = !!tgs || d === 'hotel';
    if (!out.hotel && CEL_MARINE[d]) out.marine = { tag: out.dept, label: CEL_MARINE[d][0], toText: CEL_MARINE[d][1] };
    if (!out.hotel && (d === 'MED' || d === 'CAS')) { out.operating = true; out.opsName = d === 'MED' ? 'Medical' : 'Casino (slots)'; }
    if (!out.hotel && !out.marine && !out.operating && code && !d) out.dept = '';          // a department number we don't know
    return out;
  }
  function parseTitle(title, style) {
    if (style === 'cel') return parseTitleCel(title);
    const t = String(title || '').trim().replace(/^!+\s*/, '');
    const out = { tags: [], acct: '', dept: '', hotel: false, marine: null, operating: false, refurb: false, coded: false };
    if (!/^!/.test(String(title || '').trim()) && !/^[A-Z&]{2,6}\s*[:;]/i.test(t)) return out;
    const m = /^((?:[A-Z0-9&]{2,6}\s*[:;]\s*|[A-Z]{2}\s+(?=[A-Z&]{2,6}\s*[:;]))+)/i.exec(t);
    if (!m) return out;
    out.coded = true;
    const parts = m[1].toUpperCase().split(/[:;\s]+/).filter(Boolean);
    parts.forEach((p, i) => {
      if (/^6\d{5}$/.test(p)) { if (!out.acct) out.acct = p; }
      else if (/^\d+$/.test(p) || /^Q[1-4]$/.test(p)) { /* system numbers and quarters */ }
      else out.tags.push(p);
    });
    const isDept = (x) => DEPT_HOTEL.has(x) || DEPT_MARINE[x] || DEPT_OPERATING.has(x) || DEPT_REFURB.has(x) || DEPT_PEST.has(x);
    const dept = out.tags.find(isDept) || '';
    out.dept = dept;
    out.hotel = out.tags.some((x) => DEPT_HOTEL.has(x)) || DEPT_PEST.has(dept);
    if (!out.hotel && DEPT_MARINE[dept]) out.marine = { tag: dept, label: DEPT_MARINE[dept][0], toText: DEPT_MARINE[dept][1] };
    out.operating = !out.hotel && DEPT_OPERATING.has(dept);
    out.refurb = !out.hotel && DEPT_REFURB.has(dept);
    return out;
  }

  /* ---------- the Item Category Code: many categories are account names ("MAIN_DISHWASHERS", "COLD_ROOMS,_MAINT._AND_SERVICE");
     group codes say the family ("FAC>GALLEY", "ENG>ENGINE"). opts.catAccounts maps a normalised category to an account. ---------- */
  const CAT_GROUPS = { 'FAC>GALLEY': ['hotel', '631201'], 'ENG>GALLEY': ['hotel', '631201'], 'FAB>GALLEY': ['hotel', '631201'], 'FAC>LAUNDRY EQUIPMENT': ['hotel', '631101'], 'CAS>GYM': ['hotel', '631602'],
    'ENG>ENGINE': ['marine', ''], 'ENG>HVAC-REFRIGERATION': ['marine', '622301'], 'ENG>WASTE PROCESSING EQUIPMENT': ['marine', '622204'], 'DCK>WASTE STREAMS': ['marine', '622205'], 'ENG>DECK': ['marine', '623101'], 'DCK>DECK': ['marine', '623101'], 'DCK>SAFETY': ['marine', '623203'],
    'FAC>LIGHTING': ['marine', '622405'], 'ELC>ELECTRICAL': ['marine', ''], 'FLOOR_CARE_EQUIPMENT': ['operating', ''], 'TECHNOLOGY>HARDWARE>EQUIPMENT': ['operating', ''], 'CAS>CASINO': ['operating', ''], 'SLOT_PARTS': ['operating', ''], 'ARCADE_PARTS': ['operating', ''], 'MED>MEDICAL': ['operating', ''],
    'ENG>TOOLS-INSTRUMENTS': ['consumable', ''], 'TOOLS_&_INSTRUMENTS_-_BASELINE': ['consumable', ''], 'ENG>METALS-FASTENERS': ['consumable', ''], 'ENG>PIPES-VALVES-FITTINGS': ['consumable', ''], 'ENG>LUBES-CHEMICALS': ['consumable', ''], 'ENG>WELDING MATERIALS-EQUIPMENT': ['consumable', ''],
    'WELDING_SUPPLIES_AND_MATERIAL': ['consumable', ''], 'STEEL_AND_PIPE,_FITTINGS_AND_CONSUMABLES_(OTHER)': ['consumable', ''], 'STEEL,_AND_PIPE_MATERIAL': ['consumable', ''], 'FITTINGS,_FASTENERS_AND_GENERAL_CONSUMABLES': ['consumable', ''], 'CHEMICAL_SUPPLIES': ['consumable', ''], 'CLEANING_SUPPLIES': ['consumable', ''], 'LUBRICANTS_AND_HYDRAULIC_OIL': ['consumable', ''], 'PAINT,_BATTERIES,_FILTERS': ['consumable', ''], 'PAINTS_&_COATINGS_-_BASELINE': ['consumable', ''] };
  const catNorm = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9>&]+/g, ' ').trim();
  function catClass(cat, opts) {
    const c = String(cat || '').toUpperCase().trim(); if (!c) return null;
    const g = CAT_GROUPS[c]; if (g) return { kind: g[0], acct: g[1], cat: c };
    const acct = opts.catAccounts && opts.catAccounts.get(catNorm(c));
    if (acct) return { kind: opts.isMarineNat(acct) ? 'marine' : opts.isHotelNat(acct) ? 'hotel' : /^65|^66/.test(acct) ? 'operating' : 'other', acct, cat: c };
    return null;
  }
  /* Build the category -> account map once from the account structure: { '631206': 'Main Dishwashers', ... } */
  function catAccountsFrom(accounts) {
    const m = new Map();
    for (const [a, desc] of Object.entries(accounts)) { const k = catNorm(String(desc).replace(/\s+/g, '_')); if (k && !m.has(k)) m.set(k, a); }
    return m;
  }

  /* ---------- reading text ---------- */
  function norm(s) {
    return String(s || '').toUpperCase()
      .replace(/\bD\s*\/\s*W\b/g, ' DW ').replace(/\bA\s*\/\s*C\b/g, ' AC ').replace(/\bW\s*\/\s*T\b/g, ' WT ')
      .replace(/\d+(?:[.,]\d+)?\s*-?\s*BARG?\b/g, ' ')
      .replace(/[^A-Z0-9]+/g, ' ').trim().split(' ').filter(Boolean)
      .map((w) => (w.length > 3 && w.endsWith('S') && !w.endsWith('SS') && !/^(AHU|FCU|ESB|MSB|GSP|IAS|LNG)S$/.test(w) ? w.slice(0, -1) : w.replace(/^(AHU|FCU)S$/, '$1')));
  }
  const INDEX = new Map();
  function addPhrase(phrase, entry) {
    const toks = norm(phrase); if (!toks.length) return;
    const key = toks.join(' ');
    let list = INDEX.get(toks[0]); if (!list) INDEX.set(toks[0], list = []);
    let e = list.find((x) => x.key === key);
    if (!e) { e = { key, toks, label: phrase, marine: [], hotel: [], loc: false, generic: false, neutral: false }; list.push(e); }
    if (entry.marine) e.marine.push(entry.marine);
    if (entry.hotel && !e.hotel.includes(entry.hotel)) e.hotel.push(entry.hotel);
    if (entry.loc) e.loc = true; if (entry.generic) e.generic = true; if (entry.neutral) e.neutral = true;
  }
  for (const [acct, l] of Object.entries(MARINE)) { for (const p of l.id || []) addPhrase(p, { marine: [acct, 3] }); for (const p of l.hint || []) addPhrase(p, { marine: [acct, 2] }); }
  for (const [acct, l] of Object.entries(HOTEL)) for (const p of l) addPhrase(p, { hotel: acct });
  for (const p of LOCATION) addPhrase(p, { loc: true });
  for (const p of GENERIC) addPhrase(p, { generic: true });
  for (const p of NEUTRAL) addPhrase(p, { neutral: true });
  for (const list of INDEX.values()) list.sort((a, b) => b.toks.length - a.toks.length);

  /* Reads one piece of text. A phrase that is also hotel equipment counts as hotel (e.g. none today, but safe). */
  const CACHE = new Map();
  function read(text) {
    const key = String(text || '');
    const hit0 = CACHE.get(key); if (hit0) return hit0;
    if (CACHE.size > 200000) CACHE.clear();
    const r0 = readText(key); CACHE.set(key, r0); return r0;
  }
  function readText(text) {
    const toks = norm(text), r = { marine: new Map(), hotel: new Map(), loc: [], generic: [], words: [] };
    const seen = new Set();
    for (let i = 0; i < toks.length;) {
      const hit = (INDEX.get(toks[i]) || []).find((e) => e.toks.every((t, j) => toks[i + j] === t));
      if (!hit) { i++; continue; }
      i += hit.toks.length;
      if (seen.has(hit.key)) continue; seen.add(hit.key);
      if (hit.neutral) continue;
      if (hit.hotel.length) { for (const a of hit.hotel) { const x = r.hotel.get(a) || { w: 0, words: [] }; x.w += 3; x.words.push(hit.label); r.hotel.set(a, x); } continue; }
      if (hit.marine.length) { for (const [a, w] of hit.marine) { const x = r.marine.get(a) || { w: 0, id: 0, words: [] }; x.w += w; if (w >= 3) x.id++; x.words.push(hit.label); r.marine.set(a, x); } continue; }
      if (hit.loc) r.loc.push(hit.label); else if (hit.generic) r.generic.push(hit.label);
    }
    let best = null; for (const [a, x] of r.marine) if (!best || x.w > best.w || (x.w === best.w && x.id > best.id)) best = { acct: a, ...x };
    r.best = best;
    r.mScore = best ? best.w : 0;
    r.mId = best ? best.id > 0 : false;
    r.hScore = [...r.hotel.values()].reduce((s, x) => s + x.w, 0);
    r.hWords = [...new Set([...r.hotel.values()].flatMap((x) => x.words))];
    return r;
  }
  /* The class of one piece of text: hotel (names hotel equipment), marine (names a Marine system),
     hint (only a weak Marine pointer, no location), or generic. */
  function classOf(r) {
    if (r.hScore > 0) return 'hotel';
    if (r.mId) return 'marine';
    // a weak pointer alone: a location word cancels it, apart from lighting and hotel-area electrics, which are Marine accounts wherever they are
    if (r.mScore >= 2) return r.loc.length && !LOC_PROOF.has(r.best.acct) ? 'generic' : 'hint';
    return 'generic';
  }
  const LOC_PROOF = new Set(['622405', '622407']);
  /* supplier name -> the first entry of the list it contains (names normalised once, results cached) */
  const NORMED = new Map(), SUP_CACHE = new Map();
  const matchList = (name, list) => {
    let ln = NORMED.get(list); if (!ln) NORMED.set(list, ln = list.map((x) => [x, ' ' + norm(x).join(' ') + ' ']));
    const key = (list === HOTEL_SUPPLIERS ? 'H|' : 'M|') + String(name || '');
    if (SUP_CACHE.has(key)) return SUP_CACHE.get(key);
    const n = ' ' + norm(name).join(' ') + ' ';
    const hit = (ln.find(([, x]) => n.includes(x)) || [''])[0];
    SUP_CACHE.set(key, hit); return hit;
  };

  /* ---------- part numbers: maker ref / item number seen on Marine accounts on other POs ---------- */
  function partKey(s) {
    const k = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    return k.length >= 6 && (k.match(/\d/g) || []).length >= 3 && !/^(.)\1+$/.test(k) && !/^AMOS/.test(k) ? k : '';
  }
  /* rows: [{ key, lines: [{ nat, mk, no, void }] }] -> part -> { marine: Set(po), hotel: Set(po), accts: Map(nat -> n) } */
  function buildPartIndex(pos, isMarineNat, isHotelNat) {
    const idx = new Map();
    for (const p of pos) for (const l of p.lines || []) {
      if (l.void || !l.nat) continue;
      for (const k of new Set([partKey(l.mk), partKey(l.no)])) {
        if (!k) continue;
        let x = idx.get(k); if (!x) idx.set(k, x = { marine: new Set(), hotel: new Set(), accts: new Map() });
        if (isMarineNat(l.nat)) { x.marine.add(p.key); x.accts.set(l.nat, (x.accts.get(l.nat) || 0) + 1); }
        else if (isHotelNat(l.nat)) x.hotel.add(p.key);
      }
    }
    return idx;
  }

  /* ---------- the check for one PO ----------
     po: { key, title, desc, supplier, requester, lines: [{ n, d, mk, no, nat, usd, void }] }
     opts: { isHotelNat, isMarineNat, acctName, drydockTwin, parts } */
  /* Celebrity: the title style is read differently and the hotel team's tag is TGSC. */
  function check(po, opts) {
    const r = checkCore(po, opts);
    if (r && opts.style === 'cel' && r.why) r.why = r.why.map((w) => w.replace(/\bTGS\b/g, 'TGSC'));
    return r;
  }
  function checkCore(po, opts) {
    const hotelLines = (po.lines || []).filter((l) => !l.void && l.nat && opts.isHotelNat(l.nat));
    if (!hotelLines.length) return null;
    const name = (a) => `${a} ${opts.acctName(a) || ''}`.trim();
    let tt = parseTitle(po.title || '', opts.style);
    if (!tt.coded && po.desc) tt = parseTitle(po.desc, opts.style);
    const strip = opts.style === 'cel' ? (x) => ' ' + String(x || '').replace(/(?:^|[^A-Z])(?:TGSC|TSGC|TGS|TSG)(?![A-Z])/gi, ' ').replace(/(?<!\d)\d{2}\s*(?:DD|[PUSDJCX])(?:\d{4}|\d{2})?(?=[=\-\s:@]|$)/gi, ' ') : (x) => String(x || '').trim().replace(/^!+\s*/, '').replace(/^(?:[A-Z0-9&]{2,6}\s*[:;]\s*|[A-Z]{2}\s+(?=[A-Z&]{2,6}\s*[:;]))+/i, ' ');
    const headText = `${strip(po.title)} ${po.desc && po.desc !== po.title ? strip(po.desc) : ''}`;
    const head = read(headText), headClass = classOf(head);
    const chargedNats0 = [...new Set(hotelLines.map((l) => l.nat))];
    // the title coded to an account: a Marine account is a Marine order; another Hotel account is a miscode within Hotel Technical
    const titleMarine = tt.acct && opts.isMarineNat(tt.acct) ? tt.acct : '';
    const titleOtherHotel = tt.acct && opts.isHotelNat(tt.acct) && tt.acct !== '625108' && !chargedNats0.includes(tt.acct) && !chargedNats0.includes('625108') ? tt.acct : '';
    // item categories on the hotel lines
    const cats = hotelLines.map((l) => catClass(l.cat, opts)).filter(Boolean);
    const catMarine = cats.filter((c) => c.kind === 'marine'), catHotel = cats.filter((c) => c.kind === 'hotel'), catOper = cats.filter((c) => c.kind === 'operating'), catCons = cats.filter((c) => c.kind === 'consumable');
    const catMarineShare = hotelLines.length ? hotelLines.filter((l) => { const c = catClass(l.cat, opts); return c && c.kind === 'marine'; }).length / hotelLines.length : 0;
    const tgs = tt.hotel;
    const hotelCoded = tgs && tt.acct && opts.isHotelNat(tt.acct);     // the hotel team coded it to a Hotel Technical account
    const supHotel = matchList(po.supplier, HOTEL_SUPPLIERS), supMarine = supHotel ? '' : matchList(po.supplier, MARINE_SUPPLIERS);
    const reqText = String(po.requester || '');
    const roleHotel = HOTEL_ROLES.test(reqText), roleMarine = !roleHotel && MARINE_ROLES.test(reqText);

    const anyAmt = hotelLines.some((l) => Math.abs(+l.usd || 0) > 0.005);
    const wOf = (l) => anyAmt ? Math.abs(+l.usd || 0) : 1;
    const V = hotelLines.reduce((s, l) => s + wOf(l), 0) || 1;
    const lines = hotelLines.map((l) => {
      const r = read(`${l.d || ''} ${l.mk || ''}`);
      let cls = classOf(r);
      let part = null;
      if (opts.parts) {
        for (const k of new Set([partKey(l.mk), partKey(l.no)])) {
          const x = k && opts.parts.get(k); if (!x) continue;
          const mOther = x.marine.size - (x.marine.has(po.key) ? 1 : 0), hOther = x.hotel.size - (x.hotel.has(po.key) ? 1 : 0);
          if (mOther >= 2 && hOther === 0) { let top = null; for (const [n, c] of x.accts) if (!top || c > top[1]) top = [n, c]; part = { part: l.mk || l.no, n: mOther, acct: top && top[0] }; break; }
        }
      }
      return { l, r, cls, part, w: wOf(l) };
    });
    const share = (cls) => lines.filter((x) => x.cls === cls).reduce((s, x) => s + x.w, 0) / V;
    const mShare = share('marine'), hintShare = share('hint'), hShare = share('hotel');
    const partLines = lines.filter((x) => x.part && x.cls !== 'hotel');
    const hotelHead = headClass === 'hotel', marineHead = headClass === 'marine', hintHead = headClass === 'hint';
    const noHotelAnywhere = !hotelHead && !supHotel && hShare === 0 && !tgs && !catHotel.length;
    // generic lines follow the title: a Marine title carries them
    const effMarine = mShare + (marineHead ? share('generic') + hintShare : 0);

    let level = '', rule = '';
    if (titleMarine) { level = hotelHead || supHotel || hShare >= 0.5 ? 'medium' : 'high'; rule = 'title-account'; }
    else if (marineHead && !supHotel && hShare < 0.5) { level = tgs && !catMarine.length ? 'medium' : 'high'; rule = 'title'; }
    else if (mShare >= 0.5 && !hotelHead && !supHotel && !tgs) { level = 'high'; rule = 'lines'; }
    else if (hotelCoded && !marineHead) { /* TGS coded to a Hotel account: only the title naming a Marine system can override it */ }
    else if (tt.marine && !hotelHead && !supHotel && hShare === 0) { level = catMarine.length || mShare > 0 || hintShare > 0 || hintHead ? 'high' : 'medium'; rule = 'dept'; }
    else if (catMarineShare >= 0.5 && !hotelHead && !supHotel && hShare === 0 && !tgs && !(tt.acct && opts.isHotelNat(tt.acct))) { level = 'medium'; rule = 'category'; }
    else if (mShare >= 0.5 && !hotelHead && !supHotel) { level = 'medium'; rule = 'lines'; }
    else if (marineHead) { level = 'medium'; rule = supHotel ? 'title-hotel-supplier' : 'title-hotel-lines'; }
    else if (noHotelAnywhere && hintHead && (mShare + hintShare + share('generic')) > 0.99) { level = 'medium'; rule = 'hint-title'; }
    else if (noHotelAnywhere && mShare + hintShare >= 0.5 && (supMarine || partLines.length || roleMarine)) { level = 'medium'; rule = 'hint-lines'; }
    else if (noHotelAnywhere && supMarine) { level = 'medium'; rule = 'supplier'; }
    else if (mShare >= 0.25 && !supHotel && lines.some((x) => x.cls === 'marine')) { level = 'medium'; rule = 'mixed'; }
    else if (noHotelAnywhere && partLines.length >= 2 && partLines.reduce((s, x) => s + x.w, 0) / V >= 0.5) { level = 'medium'; rule = 'parts'; }
    if (!level) {
      // Not Marine. Two more things are suspicious on a Hotel Technical account:
      // (a) the hotel equipment named belongs to another Hotel Technical account (a washer extractor on 631206);
      // (b) nothing names hotel equipment at all: an order Hotel Technical can't recognise as its own.
      const hAcc = new Map();
      for (const [a, x] of head.hotel) hAcc.set(a, (hAcc.get(a) || 0) + x.w * 2);
      for (const x of lines) for (const [a, m] of x.r.hotel) hAcc.set(a, (hAcc.get(a) || 0) + m.w * (x.w / V) * 3);
      const charged = chargedNats0;
      const base = { used: charged, mShare: 0, hShare: hShare, hintShare: 0, support: 0, supplier: supHotel ? 'hotel' : supMarine ? 'marine' : '', lines: lineOut(lines), head: headOut(head, headClass), tags: tt.tags, tgs };
      // the title is coded to an account outside Hotel Technical and Marine (refurbishment 632xxx/625113, operating 65x/66x)
      if (tt.acct && !opts.isHotelNat(tt.acct) && !opts.isMarineNat(tt.acct)) {
        const kind = /^632|^625113$/.test(tt.acct) ? 'refurbishment' : /^6[56]/.test(tt.acct) ? 'hotel operating' : 'other';
        return { ...base, level: kind === 'refurbishment' ? 'refurb' : 'hotelops', rule: 'title-account-other', to: tt.acct, toName: opts.acctName(tt.acct) || '',
          why: [`The title is coded to ${name(tt.acct)} (a ${kind} account), but the PO is charged to ${list(charged.map(name))}`, ...(tt.operating ? [`Title tag ${tt.dept}: a ${tt.opsName || 'hotel operations'} order`] : [])] };
      }
      if (titleOtherHotel) {
        return { ...base, level: 'other', rule: 'title-account', to: titleOtherHotel, toName: opts.acctName(titleOtherHotel) || '',
          why: [`The title is coded ${name(titleOtherHotel)} but the PO is charged to ${list(charged.map(name))}`] };
      }
      const hWordsAll = head.hWords.length + lines.reduce((s, x) => s + x.r.hWords.length, 0);
      for (const c of catHotel) if (c.acct) hAcc.set(c.acct, (hAcc.get(c.acct) || 0) + 2);   // a hotel category agrees, it never flags on its own
      if (tt.refurb && tt.acct && opts.isHotelNat(tt.acct)) {
        return { ...base, level: 'nontgs', rule: 'non-tgs', to: '', toName: '',
          why: [`Refurbishment project order (title tag ${tt.dept}, no TGS) coded to ${name(tt.acct)}`, 'Hotel Technical orders carry TGS: check who should pay'] };
      }
      if (tt.refurb) {
        return { ...base, level: 'refurb', rule: 'refurb', to: '', toName: 'a refurbishment account (632xxx or 625113)', toText: 'a refurbishment account (632xxx or 625113)',
          why: [`Title tag ${tt.dept}: a refurbishment project order, not Hotel Technical`] };
      }
      if (tt.operating || (catOper.length && !catHotel.length && hAcc.size === 0 && !tgs && !(tt.acct && opts.isHotelNat(tt.acct)))) {
        return { ...base, level: 'hotelops', rule: 'operating', to: '', toName: 'a hotel operating account', toText: 'a hotel operating account',
          why: [tt.operating ? `Title tag ${tt.dept}: a ${tt.opsName || OPS_NAME[tt.dept] || tt.dept} order charged to Hotel Technical (${list(charged.map(name))})` : `Item category ${catOper[0].cat} is hotel operations (not technical), charged to Hotel Technical`,
            'Hotel operations orders belong on a hotel operating account, not Hotel Technical'] };
      }
      // Not ordered by Hotel Technical: a Marine department on hotel equipment. Not a Marine expense, but not a TGS order either.
      if (tt.marine) {
        return { ...base, level: 'nontgs', rule: 'non-tgs', to: '', toName: '',
          why: [`${tt.marine.label} (title tag ${tt.dept}, no TGS) for hotel equipment${hWordsAll ? ': ' + list([...new Set([...head.hWords, ...lines.flatMap((x) => x.r.hWords)])]) : ''}`, 'Hotel Technical orders carry TGS: check who should pay'] };
      }
      if (hWordsAll && hAcc.size && !charged.includes('625108') && ![...hAcc.keys()].some((a) => charged.includes(a))) {
        let top = ''; for (const [a, v] of hAcc) if (!top || v > hAcc.get(top)) top = a;
        const words = [...new Set([...head.hWords, ...lines.flatMap((x) => x.r.hWords)])];
        const sameFam = opts.sameFamily && charged.some((n) => opts.sameFamily(n, top));
        // the hotel team coded the title to the account charged: a sibling account of the same family is routine booking
        if (sameFam && hotelCoded && charged.includes(tt.acct)) return null;
        return { ...base, level: 'other', rule: 'hotel-other', to: top, toName: opts.acctName(top) || '', hShare: 1, sameFamily: !!sameFam,
          why: [`${words.length ? list(words) + (words.length === 1 ? ' belongs' : ' belong') : 'The item category points'} to ${name(top)}, not to ${list(charged.map(name))}${sameFam ? ' (same account family)' : ''}`] };
      }
      if (tt.coded && !tgs && !tt.dept) {
        return { ...base, level: 'nontgs', rule: 'non-tgs', to: '', toName: '',
          why: [`Title tags ${tt.tags.join(':') || '(none)'}: no TGS and no known department`, 'Hotel Technical orders carry TGS: check who should pay'] };
      }
      if (noHotelAnywhere && !tt.acct && !supMarine && mShare === 0 && hintShare === 0 && !hintHead && !head.loc.length) {
        return { ...base, level: 'unclear', rule: 'no-hotel-words', to: '', toName: '',
          why: ['Nothing in the title, the lines, the supplier, the item category or a title tag says Hotel Technical', ...(catCons.length ? [`Item category ${catCons[0].cat}: tools or consumables, not equipment`] : []), ...(roleMarine ? [`Requisitioner: ${reqText}`] : [])] };
      }
      return null;
    }
    // two independent kinds of support and nothing hotel anywhere -> high
    const support = [marineHead || hintHead, mShare + hintShare >= 0.5, !!supMarine, partLines.length > 0, roleMarine, catMarine.length > 0, !!tt.marine].filter(Boolean).length;
    if (level === 'medium' && noHotelAnywhere && support >= 3 && rule !== 'mixed') level = 'high';

    // the suggested account: Marine evidence by account, the title counted as the whole PO
    const score = new Map();
    const add = (a, v) => { if (a) score.set(a, (score.get(a) || 0) + v); };
    if (titleMarine) add(titleMarine, 100);
    if (head.best && (marineHead || hintHead)) for (const [a, x] of head.marine) add(a, x.w * 2.5);   // the title names what the order is for
    for (const c of catMarine) if (c.acct) add(c.acct, 2);
    if (tt.marine && tt.marine.tag === 'REF' && !score.size) add('622305', 1);
    for (const x of lines) if (x.cls === 'marine' || x.cls === 'hint') for (const [a, m] of x.r.marine) add(a, m.w * (x.w / V) * 3);
    for (const x of partLines) add(x.part.acct, 2 * (x.w / V));
    let to = ''; for (const [a, v] of score) if (!to || v > score.get(to)) to = a;
    if (!to && supMarine) to = '';
    const chargedNats = [...new Set(hotelLines.map((l) => l.nat))];
    const onDrydock = chargedNats.every((n) => n === '625108');
    const suggested = to && onDrydock && opts.drydockTwin ? (opts.drydockTwin(to) || to) : to;
    const toText = suggested ? '' : tt.marine ? tt.marine.toText : supMarine ? 'a Marine Technical account' : '';

    // what was read, in words
    const why = [];
    if (titleMarine) why.push(`The title is coded to ${name(titleMarine)}, a Marine account`);
    if (tt.marine) why.push(`${tt.marine.label} (title tag ${tt.marine.tag}, no TGS): Hotel Technical orders carry TGS`);
    if (catMarine.length) why.push(`Item category ${[...new Set(catMarine.map((c) => c.cat))].slice(0, 2).join(', ')} on ${catMarine.length} of ${hotelLines.length} line${hotelLines.length === 1 ? '' : 's'}${catMarine[0].acct ? ` (${name(catMarine[0].acct)})` : ''}`);
    if (marineHead || hintHead) why.push(`Title: ${list(head.best.words)} ${marineHead ? 'name' : 'point to'} ${name(head.best.acct)}`);
    if (hotelHead) why.push(`Title names hotel equipment (${list(head.hWords)}), but the lines below look Marine`);
    const mLines = lines.filter((x) => x.cls === 'marine'), hLines = lines.filter((x) => x.cls === 'hint');
    if (mLines.length) why.push(`${mLines.length} of ${lines.length} line${lines.length === 1 ? '' : 's'} (${pct(mShare)} of the Hotel Technical value) name a Marine system: ${list([...new Set(mLines.flatMap((x) => x.r.best.words))])}`);
    if (hLines.length) why.push(`${hLines.length} line${hLines.length === 1 ? '' : 's'} point to Marine: ${list([...new Set(hLines.flatMap((x) => x.r.best.words))])}`);
    if (supMarine) why.push(`Supplier ${po.supplier} is a Marine supplier`);
    if (supHotel) why.push(`Supplier ${po.supplier} is a hotel equipment supplier`);
    if (partLines.length) why.push(`${partLines.length} part number${partLines.length === 1 ? ' is' : 's are'} charged only to Marine accounts on other POs (e.g. ${partLines[0].part.part} on ${partLines[0].part.n} POs, ${name(partLines[0].part.acct)})`);
    if (roleMarine) why.push(`Requisitioner: ${reqText}`);
    if (tgs) why.push('Title carries the TGS tag (Hotel Technical)');
    if (catHotel.length) why.push(`Item category ${catHotel[0].cat} is Hotel Technical`);
    if (noHotelAnywhere) why.push('No hotel equipment, hotel supplier, TGS tag or hotel category');
    else if (hShare > 0) why.push(`${pct(hShare)} of the value is on lines that name hotel equipment`);

    return {
      level, rule, to: suggested, toName: suggested ? opts.acctName(suggested) || '' : toText, toText, tags: tt.tags, tgs,
      used: chargedNats, mShare, hShare, hintShare, support, why,
      supplier: supMarine ? 'marine' : supHotel ? 'hotel' : '',
      lines: lineOut(lines), head: headOut(head, headClass),
    };
  }
  /* ======================================================================================
     The other way round: POs on Marine accounts (621xxx to 625xxx, apart from 625108 and 625113).
     1. Hotel order on a Marine account: ordered by Hotel Technical (TGS / TGSC) or naming hotel equipment
        or a hotel maker, with nothing naming a Marine system. Not applied to 622405 lighting and 622407
        hotel electrics: those are Marine accounts for hotel areas by design.
     2. Another Marine account: the title or most of the order value names a Marine system that belongs to
        another Marine account, of another family, while nothing points to the account charged. At drydock
        (625xxx) the matching drydock account is expected (622303 -> 625106).
     ====================================================================================== */
  const HOTEL_AREA_MARINE = new Set(['622405', '622407']);
  /* Hotel words that mean something else in the engine room or on deck (STB = starboard, DW = distilled water,
     doors and locks of cold rooms, watertight doors and pods): they don't make a Marine-account order a hotel one. */
  const MARINE_SIDE_AMBIGUOUS = new Set(['STB', 'DW', 'SAFE', 'TROLLEY', 'STAGE', 'TURNTABLE', 'WC', 'DOOR', 'DOORS', 'DOOR LOCK', 'DOOR HINGE', 'HINGE', 'LOCK', 'SLIDING DOOR', 'USPH', 'CHILLER', 'FREEZER', 'FRIDGE', 'REFRIGERATOR']);
  /* Accounts that hold each other's work: an overhaul account and the systems it overhauls, overlapping door accounts. */
  const MARINE_FITS = { '624201': /^6225|^622[123]/, '624202': /^6225|^622[123]/, '624203': /^622404|^6226/, '624204': /^622504/, '624205': /^622503/, '624206': /^622301/, '624207': /^62230[45]/,
    '624101': /^6/, '624301': /^6/, '621104': /^623207$/, '623207': /^621104$/, '622404': /^622502$/, '622502': /^622404$/ };
  const MAKER_WORDS = new Set(MARINE_SUPPLIERS.map((x) => norm(x).join(' ')));
  ['BALLAST', 'SHAFT SEAL', 'DIESEL ENGINE'].forEach((w) => MAKER_WORDS.add(norm(w).join(' ')));     // too loose to place an order on one Marine account
  /* Marine evidence by account without the maker names (Wartsila, Alfa Laval... make for many systems). */
  function systemsOnly(r) {
    const m = new Map(); let id = false;
    for (const [a, x] of r.marine) { const ws = x.words.filter((w) => !MAKER_WORDS.has(norm(w).join(' '))); if (!ws.length) continue; m.set(a, { w: x.w * ws.length / x.words.length, words: ws }); if (x.id) id = true; }
    return { m, id };
  }
  function checkMarine(po, opts) {
    const mLines = (po.lines || []).filter((l) => !l.void && l.nat && opts.isMarineNat(l.nat));
    if (!mLines.length) return null;
    const name = (a) => `${a} ${opts.acctName(a) || ''}`.trim();
    const TG = opts.style === 'cel' ? 'TGSC' : 'TGS';
    let tt = parseTitle(po.title || '', opts.style);
    if (!tt.coded && po.desc) tt = parseTitle(po.desc, opts.style);
    const strip = opts.style === 'cel'
      ? (x) => ' ' + String(x || '').replace(/(?:^|[^A-Z])(?:TGSC|TSGC|TGS|TSG)(?![A-Z])/gi, ' ').replace(/(?<!\d)\d{2}\s*(?:DD|[PUSDJCX])(?:\d{4}|\d{2})?(?=[=\-\s:@]|$)/gi, ' ')
      : (x) => String(x || '').trim().replace(/^!+\s*/, '').replace(/^(?:[A-Z0-9&]{2,6}\s*[:;]\s*|[A-Z]{2}\s+(?=[A-Z&]{2,6}\s*[:;]))+/i, ' ');
    const head = read(`${strip(po.title)} ${po.desc && po.desc !== po.title ? strip(po.desc) : ''}`), headClass = classOf(head);
    const charged = [...new Set(mLines.map((l) => l.nat))];
    const anyAmt = mLines.some((l) => Math.abs(+l.usd || 0) > 0.005);
    const wOf = (l) => anyAmt ? Math.abs(+l.usd || 0) : 1;
    const V = mLines.reduce((t, l) => t + wOf(l), 0) || 1;
    const lines = mLines.map((l) => { const r = read(`${l.d || ''} ${l.mk || ''}`); return { l, r, cls: classOf(r), w: wOf(l), part: null }; });
    const share = (c) => lines.filter((x) => x.cls === c).reduce((t, x) => t + x.w, 0) / V;
    const mShare = share('marine'), hintShare = share('hint'), hShare = share('hotel');
    const supHotel = matchList(po.supplier, HOTEL_SUPPLIERS), supMarine = supHotel ? '' : matchList(po.supplier, MARINE_SUPPLIERS);
    const marineHead = headClass === 'marine', hotelHead = headClass === 'hotel';
    const cats = mLines.map((l) => catClass(l.cat, opts)).filter(Boolean);
    const base = { used: charged, mShare, hShare, hintShare, tags: tt.tags, tgs: tt.hotel, lines: lineOut(lines), head: headOut(head, headClass) };
    const words = (list) => list.slice(0, 4).map((w) => w.toUpperCase()).join(', ');
    const onDrydock = charged.every((n) => /^625/.test(n));

    // ---- 1. a hotel order on a Marine account
    const titleHotel = tt.acct && opts.isHotelNat(tt.acct) ? tt.acct : '';
    if (!charged.every((n) => HOTEL_AREA_MARINE.has(n)) && !marineHead && mShare < 0.5) {
      const hAcc = new Map();
      for (const [a, x] of head.hotel) hAcc.set(a, (hAcc.get(a) || 0) + x.w * 2);
      for (const x of lines) for (const [a, m] of x.r.hotel) hAcc.set(a, (hAcc.get(a) || 0) + m.w * (x.w / V) * 3);
      for (const c of cats) if (c.kind === 'hotel' && c.acct) hAcc.set(c.acct, (hAcc.get(c.acct) || 0) + 2);
      if (titleHotel) hAcc.set(titleHotel, (hAcc.get(titleHotel) || 0) + 100);
      const okW = (list) => list.filter((w) => !MARINE_SIDE_AMBIGUOUS.has(String(w).toUpperCase()));
      const hWords = okW([...new Set([...head.hWords, ...lines.flatMap((x) => x.r.hWords)])]);
      const headH = okW(head.hWords).length > 0;
      const hShare2 = lines.filter((x) => x.cls === 'hotel' && okW(x.r.hWords).length).reduce((t, x) => t + x.w, 0) / V;
      for (const a of [...hAcc.keys()]) if (!titleHotel || a !== titleHotel) { const inHead = [...head.hotel].some(([b, x]) => b === a && okW(x.words).length); const inLines = lines.some((x) => x.r.hotel.has(a) && okW(x.r.hotel.get(a).words).length); if (!inHead && !inLines && !cats.some((c) => c.acct === a)) hAcc.delete(a); }
      const why = [];
      if (titleHotel) why.push(`The title is coded to ${name(titleHotel)}, a Hotel Technical account`);
      if (tt.hotel) why.push(`Ordered by Hotel Technical (title tag ${TG})`);
      if (headH) why.push(`Title names hotel equipment: ${words(okW(head.hWords))}`);
      if (hShare2 > 0) why.push(`${Math.round(hShare2 * 100)}% of the value on Marine accounts is on lines naming hotel equipment${hWords.length ? ': ' + words(hWords) : ''}`);
      if (supHotel) why.push(`Supplier ${po.supplier} is a hotel equipment supplier`);
      const selfCoded = tt.acct && charged.includes(tt.acct);        // the title is coded to the account charged: done on purpose
      const strong = titleHotel || (headH && hShare2 >= 0.5) || (headH && hShare2 === 0 && lines.every((x) => x.cls === 'generic')) || hShare2 >= 0.8 || (tt.hotel && !selfCoded && (supHotel || hShare2 > 0 || hAcc.size > 0));
      const weak = (tt.hotel && !selfCoded) || (supHotel && mShare === 0 && hintShare === 0 && headH);
      if (strong || weak) {
        let top = ''; for (const [a, v] of hAcc) if (!top || v > hAcc.get(top)) top = a;
        const to = onDrydock ? '625108' : top;
        if (mShare > 0 || hintShare > 0) why.push(`${Math.round((mShare + hintShare) * 100)}% of the value is on lines pointing to Marine`);
        return { ...base, level: 'onmarine', rule: titleHotel ? 'title-account' : strong ? 'hotel' : 'tgs', to, toName: to ? opts.acctName(to) || '' : '', toText: to ? '' : 'a Hotel Technical account (631xxx)',
          why: [...why, `Charged to ${charged.map(name).join(' and ')}`] };
      }
    }

    // ---- 2. another Marine account (not at drydock: 625xxx is booked by project)
    if (onDrydock) return null;
    const score = new Map(), add = (a, v) => { if (a) score.set(a, (score.get(a) || 0) + v); };
    const titleMarine = tt.acct && opts.isMarineNat(tt.acct) ? tt.acct : '';
    if (titleMarine) add(titleMarine, 100);
    // what the order is for: the system after "F/" or "FOR" in the title ("ALTERNATOR F/LIFEBOAT" is a lifeboat part)
    const forPart = /(?:\bF\s*\/|\bFOR\b|\bF\.)\s*([^@]+)/i.exec(strip(po.title || po.desc || ''));
    const purpose = forPart ? systemsOnly(read(forPart[1])) : null;
    const hs = purpose && purpose.id && purpose.m.size ? purpose : systemsOnly(head);
    if (marineHead || headClass === 'hint') for (const [a, x] of hs.m) add(a, x.w * 2.5);
    let sysShare = 0;
    for (const x of lines) if (x.cls === 'marine' || x.cls === 'hint') { const ls = systemsOnly(x.r); for (const [a, m] of ls.m) add(a, m.w * (x.w / V) * 3); if (ls.id) sysShare += x.w / V; }
    for (const c of cats) if (c.kind === 'marine' && c.acct) add(c.acct, 1);
    let top = ''; for (const [a, v] of score) if (!top || v > score.get(top)) top = a;
    if (!top) return null;
    { let ht = ''; for (const [a, x] of hs.m) if (!ht || x.w > hs.m.get(ht).w) ht = a; if (hs.id && ht && (marineHead || hs === purpose) && !titleMarine) top = ht; }   // the title says what the order is for
    const fits = (n) => n === top || (opts.sameFamily && opts.sameFamily(n, top)) || (MARINE_FITS[n] && MARINE_FITS[n].test(top)) || (MARINE_FITS[top] && MARINE_FITS[top].test(n));
    if (charged.some(fits)) return null;
    const own = Math.max(0, ...charged.map((n) => score.get(n) || 0));
    let headTop = ''; for (const [a, x] of hs.m) if (!headTop || x.w > hs.m.get(headTop).w) headTop = a;
    const clear = titleMarine === top || ((marineHead || hs === purpose) && hs.id && headTop === top) || sysShare >= 0.5;
    if (!clear || own >= score.get(top) * 0.5) return null;
    const to = onDrydock && opts.drydockTwin ? (opts.drydockTwin(top) || top) : top;
    const why = [];
    if (titleMarine === top) why.push(`The title is coded to ${name(top)}`);
    if (headTop) why.push(`Title: ${words(hs.m.get(headTop).words)} ${hs.id ? 'name' : 'point to'} ${name(headTop)}`);
    const mL = lines.filter((x) => systemsOnly(x.r).id);
    if (mL.length) why.push(`${mL.length} of ${lines.length} line${lines.length === 1 ? '' : 's'} (${Math.round(sysShare * 100)}% of the value) name a Marine system: ${words([...new Set(mL.flatMap((x) => [...systemsOnly(x.r).m.values()].flatMap((m) => m.words)))])}`);
    if (supMarine) why.push(`Supplier ${po.supplier} is a Marine supplier`);
    why.push(`Charged to ${charged.map(name).join(' and ')}, which nothing in the order points to`);
    return { ...base, level: 'othermarine', rule: titleMarine === top ? 'title-account' : 'marine-other', to, toName: opts.acctName(to) || '', toText: '', why };
  }
  const lineOut = (lines) => lines.map((x) => ({ n: x.l.n, cls: x.cls, words: x.cls === 'hotel' ? x.r.hWords : x.r.best ? x.r.best.words : [], acct: x.r.best ? x.r.best.acct : '', part: x.part }));
  const headOut = (head, cls) => ({ cls, words: cls === 'hotel' ? head.hWords : head.best ? head.best.words : [] });
  const list = (a) => { const x = a.slice(0, 4).map((w) => w.toUpperCase()); return x.length < 2 ? x.join('') : x.slice(0, -1).join(', ') + ' and ' + x[x.length - 1]; };
  const pct = (v) => `${Math.round(v * 100)}%`;

  return { check, checkMarine, read, classOf, buildPartIndex, partKey, parseTitle, catClass, catAccountsFrom, CAT_GROUPS, DEPT_MARINE, MARINE, HOTEL, LOCATION, GENERIC, NEUTRAL, HOTEL_SUPPLIERS, MARINE_SUPPLIERS };
})();
