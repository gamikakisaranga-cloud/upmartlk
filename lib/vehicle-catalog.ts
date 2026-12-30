type VehicleCatalog = Record<string, readonly string[]>;

const vehicleCatalogs: Record<string, VehicleCatalog> = {
  cars: {
    Acura: ['Integra', 'MDX', 'RDX', 'TLX'],
    'Alfa Romeo': ['Giulia', 'Giulietta', 'Stelvio', 'Tonale'],
    Audi: ['A3', 'A4', 'A6', 'Q3', 'Q5', 'Q7', 'Q8', 'e-tron'],
    BMW: ['1 Series', '3 Series', '5 Series', '7 Series', 'X1', 'X3', 'X5', 'X7', 'i3', 'i4', 'iX'],
    BYD: ['Atto 3', 'Dolphin', 'Seal', 'Sealion 7'],
    Chery: ['Arrizo 5', 'Tiggo 4', 'Tiggo 7', 'Tiggo 8'],
    Chevrolet: ['Camaro', 'Colorado', 'Cruze', 'Malibu', 'Silverado', 'Spark', 'Trailblazer'],
    Citroën: ['C3', 'C4', 'C5 Aircross', 'Berlingo'],
    Daihatsu: ['Mira', 'Move', 'Rocky', 'Terios', 'Xenia'],
    Dodge: ['Challenger', 'Charger', 'Durango', 'Journey'],
    Fiat: ['500', '500X', 'Panda', 'Tipo'],
    Ford: ['Bronco', 'EcoSport', 'Escape', 'Everest', 'Explorer', 'F-150', 'Focus', 'Mustang', 'Ranger'],
    Geely: ['Coolray', 'Emgrand', 'Monjaro', 'Starray'],
    Honda: ['Accord', 'BR-V', 'Civic', 'City', 'CR-V', 'Fit', 'HR-V', 'Jazz', 'Vezel'],
    Hyundai: ['Accent', 'Creta', 'Elantra', 'Ioniq 5', 'Kona', 'Santa Fe', 'Tucson', 'Venue'],
    Isuzu: ['D-Max', 'MU-X', 'Trooper'],
    Jaguar: ['E-Pace', 'F-Pace', 'F-Type', 'XE', 'XF'],
    Jeep: ['Cherokee', 'Compass', 'Grand Cherokee', 'Renegade', 'Wrangler'],
    Kia: ['Carnival', 'EV6', 'Picanto', 'Seltos', 'Sorento', 'Sportage'],
    'Land Rover': ['Defender', 'Discovery', 'Discovery Sport', 'Range Rover', 'Range Rover Evoque', 'Range Rover Sport'],
    Lexus: ['ES', 'GX', 'IS', 'LX', 'NX', 'RX', 'UX'],
    Mazda: ['CX-3', 'CX-5', 'CX-30', 'Mazda2', 'Mazda3', 'Mazda6', 'Demio'],
    'Mercedes-Benz': ['A-Class', 'C-Class', 'E-Class', 'S-Class', 'GLA', 'GLC', 'GLE', 'GLS'],
    MG: ['Comet EV', 'ZS', 'Hector', 'HS', 'MG4'],
    Mini: ['Clubman', 'Cooper', 'Countryman'],
    Mitsubishi: ['ASX', 'Attrage', 'Lancer', 'Montero', 'Outlander', 'Pajero', 'Xpander'],
    Nissan: ['Almera', 'Juke', 'Leaf', 'March', 'Navara', 'Note', 'Qashqai', 'X-Trail'],
    Peugeot: ['208', '308', '3008', '5008', 'Partner'],
    Porsche: ['911', 'Cayenne', 'Macan', 'Panamera', 'Taycan'],
    Proton: ['Iriz', 'Persona', 'Saga', 'X50', 'X70'],
    Renault: ['Captur', 'Duster', 'Kwid', 'Megane', 'Triber'],
    Skoda: ['Fabia', 'Karoq', 'Kodiaq', 'Octavia', 'Superb'],
    Subaru: ['BRZ', 'Forester', 'Impreza', 'Outback', 'XV'],
    Suzuki: ['Alto', 'Baleno', 'Celerio', 'Swift', 'Wagon R', 'Vitara', 'XL7'],
    Tesla: ['Model 3', 'Model S', 'Model X', 'Model Y', 'Cybertruck'],
    Toyota: ['Aqua', 'Axio', 'C-HR', 'Camry', 'Corolla', 'Hiace', 'Hilux', 'Land Cruiser', 'Premio', 'Prius', 'RAV4', 'Vitz', 'Yaris'],
    Volkswagen: ['Golf', 'Jetta', 'Passat', 'Polo', 'Tiguan', 'Touareg', 'ID.4'],
    Volvo: ['S60', 'S90', 'XC40', 'XC60', 'XC90'],
  },
  motorcycles: {
    Aprilia: ['RS 125', 'RS 660', 'SR 160', 'Tuono 660'],
    Bajaj: ['Avenger', 'Boxer', 'CT 100', 'Dominar', 'Discover', 'Pulsar'],
    Benelli: ['302S', '502C', 'Leoncino', 'TRK 502'],
    BMW: ['G 310 GS', 'G 310 R', 'F 750 GS', 'R 1250 GS', 'S 1000 RR'],
    CFMoto: ['300NK', '450SR', '650MT', '800MT'],
    Ducati: ['Diavel', 'Monster', 'Multistrada', 'Panigale', 'Scrambler'],
    'Harley-Davidson': ['Fat Boy', 'Iron 883', 'Nightster', 'Street Glide'],
    Hero: ['Glamour', 'HF Deluxe', 'Splendor', 'Xpulse'],
    Honda: ['Activa', 'CB 150R', 'CBR 150R', 'Dio', 'Hornet', 'PCX', 'Shine'],
    Husqvarna: ['Svartpilen 250', 'Svartpilen 401', 'Vitpilen 401'],
    'Indian Motorcycle': ['Chief', 'FTR', 'Scout'],
    Kawasaki: ['Ninja 300', 'Ninja 400', 'Ninja ZX-10R', 'Versys 650', 'Z650', 'Z900'],
    KTM: ['125 Duke', '200 Duke', '250 Duke', '390 Duke', '390 Adventure', 'RC 390'],
    Kymco: ['Agility', 'Like 150', 'People S', 'X-Town'],
    'Royal Enfield': ['Bullet 350', 'Classic 350', 'Continental GT 650', 'Himalayan', 'Meteor 350', 'Hunter 350', 'Interceptor 650'],
    Suzuki: ['Access 125', 'Burgman Street', 'Gixxer', 'Hayabusa', 'V-Strom'],
    Triumph: ['Bonneville', 'Daytona 660', 'Speed 400', 'Street Triple', 'Tiger 900'],
    TVS: ['Apache', 'Jupiter', 'Ntorq', 'Raider', 'Radeon', 'Scooty Pep'],
    Vespa: ['GTS', 'LX', 'Primavera', 'Sprint'],
    Yamaha: ['FZ', 'Fascino', 'MT-15', 'Ray ZR', 'R15', 'R3', 'XMAX'],
    Zontes: ['310R', '350E', '350T', '350X'],
  },
  'three-wheelers': {
    Bajaj: ['Maxima', 'Qute', 'RE'],
    Mahindra: ['Alfa', 'Treo'],
    Piaggio: ['Ape City', 'Ape Xtra', 'Porter'],
    TVS: ['King Deluxe', 'King Duramax', 'King EV'],
  },
  'heavy-machinery': {
    Bobcat: ['S650', 'T66', 'T770'],
    'Case Construction': ['580N', '621G', 'CX210'],
    Caterpillar: ['320', '320D', '416', '420', '428', '950'],
    Doosan: ['DX140', 'DX225', 'DL200'],
    Hitachi: ['EX200', 'ZX200', 'ZX210'],
    'JCB': ['3CX', '4CX', 'JS200', 'NXT 140'],
    'John Deere': ['310L', '410L', '5050D', '6120'],
    Kobelco: ['SK140', 'SK200', 'SK210'],
    Komatsu: ['D65', 'PC130', 'PC200', 'WA200'],
    Kubota: ['L-series', 'M-series', 'U-series'],
    LiuGong: ['CLG856', 'CLG908', 'CLG915'],
    'New Holland': ['B110', 'B90', 'E215'],
    SANY: ['SY135', 'SY215', 'SY365'],
    Volvo: ['EC210', 'EC220', 'L120'],
    XCMG: ['LW300', 'XE150', 'XE215'],
  },
  boats: {
    Bayliner: ['Element E16', 'VR5', 'VR6'],
    Beneteau: ['Antares 8', 'Oceanis 40', 'Swift Trawler 41'],
    'Boston Whaler': ['150 Montauk', '170 Montauk', '250 Outrage'],
    Honda: ['BF 50', 'BF 100', 'BF 150'],
    Kawasaki: ['STX 160', 'Ultra 310'],
    Mercury: ['FourStroke 60', 'FourStroke 115', 'Verado 250'],
    'Sea-Doo': ['FishPro', 'GTI', 'RXP-X', 'Spark'],
    'Sea Ray': ['SPX 190', 'Sundancer 320', 'Sundancer 370'],
    Suzuki: ['DF 60', 'DF 140', 'DF 200'],
    Yamaha: ['F150', 'F250', 'FX Cruiser', 'VX Cruiser'],
  },
  'vans-buses': {
    'Ashok Leyland': ['Oyster', 'Sunshine', 'Viking'],
    Daewoo: ['BH Series', 'Lestar'],
    Ford: ['E-Series', 'Transit', 'Transit Custom'],
    Fuso: ['Canter', 'Rosa', 'Super Great'],
    Hino: ['300 Series', '500 Series', '700 Series', 'Dutro', 'Liesse'],
    Hyundai: ['County', 'H-1', 'Staria', 'Universe'],
    Isuzu: ['Elf', 'Journey', 'N-Series', 'Traviz'],
    Kia: ['Bongo', 'Carnival', 'Pregio'],
    MAN: ["Lion's Coach", 'TGE', 'Truck & Bus'],
    'Mercedes-Benz': ['Sprinter', 'Tourismo', 'V-Class', 'Vito'],
    Nissan: ['Caravan', 'Civilian', 'NV350 Urvan'],
    Scania: ['Interlink', 'K-Series', 'Touring'],
    Tata: ['LP 410', 'Starbus', 'Winger'],
    Toyota: ['Coaster', 'Granvia', 'Hiace', 'LiteAce'],
    Volkswagen: ['Caravelle', 'Crafter', 'Transporter'],
    Volvo: ['B-Series', '9700', 'Buses'],
    Yutong: ['C9', 'E12', 'ZK6122'],
  },
  trucks: {
    'Ashok Leyland': ['Dost', 'Ecomet', 'Partner'],
    BharatBenz: ['1217R', '1617R', '2523R'],
    DAF: ['LF', 'CF', 'XF'],
    Dongfeng: ['Captain', 'KL', 'KC'],
    Fuso: ['Canter', 'Fighter', 'Shogun'],
    Hino: ['300 Series', '500 Series', '700 Series', 'Ranger'],
    Isuzu: ['D-Max', 'Elf', 'Forward', 'Giga'],
    Iveco: ['Daily', 'Eurocargo', 'S-Way'],
    JAC: ['N-Series', 'X-Series'],
    Kenworth: ['T680', 'T880', 'W900'],
    MAN: ['TGS', 'TGX', 'TGM'],
    'Mercedes-Benz': ['Actros', 'Atego', 'Axor', 'Econic'],
    Peterbilt: ['389', '579', '567'],
    Scania: ['G-Series', 'P-Series', 'R-Series', 'S-Series'],
    Tata: ['Prima', 'Signa', 'Ultra'],
    'UD Trucks': ['Croner', 'Quester', 'Kuzer'],
    Volvo: ['FH', 'FM', 'FMX', 'FE'],
  },
};

const allVehicleModels: VehicleCatalog = Object.values(vehicleCatalogs).reduce<VehicleCatalog>((all, catalog) => {
  for (const [make, models] of Object.entries(catalog)) {
    all[make] = [...new Set([...(all[make] ?? []), ...models])];
  }
  return all;
}, {});

function getCatalog(subcategorySlug?: string) {
  return subcategorySlug ? vehicleCatalogs[subcategorySlug] ?? allVehicleModels : allVehicleModels;
}

export function getVehicleMakes(subcategorySlug?: string) {
  return Object.keys(getCatalog(subcategorySlug)).sort((a, b) => a.localeCompare(b));
}

export function getVehicleModels(subcategorySlug: string | undefined, make: string) {
  const catalog = getCatalog(subcategorySlug);
  if (make.trim()) {
    const matchingMake = Object.keys(catalog).find((name) => name.toLowerCase() === make.trim().toLowerCase());
    return matchingMake ? [...catalog[matchingMake]].sort((a, b) => a.localeCompare(b)) : [];
  }
  return [...new Set(Object.values(catalog).flat())].sort((a, b) => a.localeCompare(b));
}
