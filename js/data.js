// Single source of truth for the Asia Disney trip planner.
// DEFAULT_DATA (via makeDefaultData) is the starting point for the editable data stored in localStorage.
// REFERENCE is read-only fact data (verified status, source, date checked) and is never stored or exported.
// Figures come from .agents/tasks/facts.md, checked 2026-12-08. No 2028 prices exist yet, so every price is a 2026/27 figure.
const SCHEMA_VERSION = 2;
const STORAGE_KEY = 'asia-disney-planner-data';
const BACKUP_KEY = 'asia-disney-planner-backup';
const LEGACY_CHECKLIST_KEY = 'asia-disney-checklist';
const CHECKED = '2026-12-08';
const BOOKING_STATUSES = ['idea', 'shortlisted', 'booked'];
const VERIFICATION = ['verified', 'indicative', 'unverified'];
const CABINS = ['economy', 'premium economy', 'business'];
const TIERS = ['budget', 'mid', 'premium'];
const FOOD_LEVELS = ['none', 'budget', 'mid', 'premium'];
const CURRENCIES = ['GBP', 'JPY', 'CNY', 'HKD', 'USD'];

// The original page keyed ticks by position ("check-<group>-<item>"). This maps those keys to the stable ids below.
const LEGACY_CHECK_MAP = {
    'check-0-0': 'ck-flights', 'check-0-1': 'ck-tokyo-hotel', 'check-0-2': 'ck-insurance', 'check-0-3': 'ck-passport',
    'check-1-0': 'ck-sh-hotel', 'check-1-1': 'ck-hk-hotel', 'check-1-2': 'ck-tokyo-tickets', 'check-1-3': 'ck-vpn', 'check-1-4': 'ck-alipay', 'check-1-5': 'ck-esim',
    'check-2-0': 'ck-sh-tickets', 'check-2-1': 'ck-hk-tickets', 'check-2-2': 'ck-apps', 'check-2-3': 'ck-visa', 'check-2-4': 'ck-packing-list',
    'check-3-0': 'ck-esim-on', 'check-3-1': 'ck-maps', 'check-3-2': 'ck-cash', 'check-3-3': 'ck-docs', 'check-3-4': 'ck-charge', 'check-3-5': 'ck-pack'
};

// Optional extras. Off by default. The amount is the user's own estimate in GBP for the whole trip; none of these are priced in the research.
function makeDefaultExtras() {
    const ex = (id, label, what, hint, source, verification) => ({ id: id, label: label, what: what, hint: hint, source: source || 'n/a', checked: CHECKED, verification: verification || 'unverified', enabled: false, amount: null, booking: 'idea', actual: null });
    const NP = 'Not priced in the research. Enter your own estimate.';
    return [
        ex('ex-premier-access', 'Premier Access (paid ride and show passes)', 'Paid passes that shorten the wait for chosen rides and shows. Bought in each park\u2019s app. Not included in park tickets.',
           'Indicative 2026/27 figures from the research (section 4), not a 2028 price. Tokyo: about JPY 1,000 to 3,000 per ride, shows JPY 2,500. Shanghai: from about CNY 140 per ride, sets from CNY 435. Hong Kong: single ride from HKD 89, 3-pack HKD 199, parade pass HKD 99, Early Park Entry HKD 199 per person.',
           'https://www.neverendingvoyage.com/tokyo-disney-premier-access/ ; https://yourdisney.asia/planning/shanghai-disneyland-disney-premier-access-guide/ ; https://yourdisney.asia/planning/hong-kong-disneyland-disney-premier-access-guide/', 'indicative'),
        ex('ex-transfers', 'Airport transfers', 'Getting from each airport to the hotel and back.', NP),
        ex('ex-passes', 'Rail and metro passes', 'City rail or metro passes beyond the daily local transport estimate.', NP),
        ex('ex-insurance', 'Travel insurance', 'Cover for Japan, China and Hong Kong for both travellers.', NP),
        ex('ex-baggage', 'Extra baggage', 'Checked bags or excess weight on the flights.', NP),
        ex('ex-sim', 'eSIM or data', 'Mobile data for the three countries.', NP),
        ex('ex-souvenirs', 'Souvenirs and shopping', 'Gifts, merchandise and shopping.', NP)
    ];
}

function makeDefaultData() {
    const m = (amt, cur) => ({ amt: amt, cur: cur });
    const ho = (id, stayId, name, type, tier, low, high, note, source, verification) =>
        ({ id: id, stayId: stayId, name: name, type: type, tier: tier, low: low, high: high, note: note, source: source, checked: CHECKED, verification: verification });
    const fo = (id, legId, cabin, label, low, high, note, source, verification) =>
        ({ id: id, legId: legId, cabin: cabin, label: label, low: low, high: high, note: note, source: source, checked: CHECKED, verification: verification });
    const to = (id, park, kind, low, high, note, source, verification) =>
        ({ id: id, park: park, kind: kind, low: low, high: high, note: note, source: source, checked: CHECKED, verification: verification });
    const day = (n, date, title, desc) => ({ id: 'it-' + String(n).padStart(2, '0'), date: date, title: title, desc: desc, notes: '' });
    const ck = (id, group, text) => ({ id: id, group: group, text: text, done: false });
    const TKY = 'https://www.neverendingvoyage.com/best-tokyo-disney-hotels/';
    const SHA = 'https://www.eastchinatrip.com/shanghai-disneyland-hotel-guide/';
    const HKO = 'https://www.hongkongdisneyland.com/offers-discounts/two-nights-plus-offer/';
    return {
        schemaVersion: SCHEMA_VERSION,
        trip: {
            name: 'Asia Disney Parks 2028',
            origin: 'London Heathrow (LHR)',
            rooms: 1,
            contingencyPct: 10,
            transportActual: null,
            foodActual: null,
            contingencyActual: null
        },
        travellers: [
            { id: 't1', name: 'Darren Weintraub', passport: 'British (assumed)' },
            { id: 't2', name: 'Nicola Ross', passport: 'Not confirmed (British assumed for entry rules)' }
        ],
        fx: {
            date: '2026-12-08',
            source: 'https://open.er-api.com/v6/latest/GBP',
            note: 'Mid-market rate from the ExchangeRate-API free feed, last update Tue 8 Dec 2026 00:02 UTC. Not a card rate. The 2028 rate is unknown.',
            verification: 'verified',
            rates: { GBP: 1, JPY: 208.38, CNY: 8.6723, HKD: 10.1826, USD: 1.2994 }
        },
        // Route. Check-in dates are calculated: the first stay starts on the first flight's arrival date, the next starts when the previous ends.
        stays: [
            { id: 'st-tokyo', foodTier: 'mid', transportOn: true, city: 'Tokyo', country: 'Japan', cur: 'JPY', nights: 6, hotelOptionId: 'ho-tk-ts', booking: 'idea', actual: null, notes: '',
              transport: 2726, transportSource: 'https://www.budgetyourtrip.com/japan',
              food: { budget: [7565, 7565], mid: [7565, 7565], premium: [7565, 7565] }, foodSource: 'https://www.budgetyourtrip.com/japan' },
            { id: 'st-shanghai', foodTier: 'mid', transportOn: true, city: 'Shanghai', country: 'China', cur: 'CNY', nights: 6, hotelOptionId: 'ho-sh-ts', booking: 'idea', actual: null, notes: '',
              transport: 107, transportSource: 'https://www.budgetyourtrip.com/china',
              food: { budget: [269, 269], mid: [269, 269], premium: [269, 269] }, foodSource: 'https://www.budgetyourtrip.com/china' },
            { id: 'st-hongkong', foodTier: 'mid', transportOn: true, city: 'Hong Kong', country: 'Hong Kong', cur: 'HKD', nights: 7, hotelOptionId: 'ho-hk-mid', booking: 'idea', actual: null, notes: '',
              transport: 68, transportSource: 'https://www.budgetyourtrip.com/hong-kong',
              food: { budget: [173, 422], mid: [422, 422], premium: [422, 982] }, foodSource: 'https://www.budgetyourtrip.com/hong-kong' }
        ],
        hotels: [
            ho('ho-tk-off', 'st-tokyo', 'Off-site near Maihama (Mystays Maihama to Hilton Tokyo Bay)', 'off-site', 'budget', m(32000, 'JPY'), m(38000, 'JPY'),
               'Per night, room for two. Mystays Maihama about JPY 32,000, Hilton Tokyo Bay about JPY 38,000.', TKY, 'indicative'),
            ho('ho-tk-ts', 'st-tokyo', 'Tokyo Disney Resort Toy Story Hotel', 'on-site', 'mid', m(51000, 'JPY'), m(60500, 'JPY'),
               'Per night, room for two. JPY 51,000 to 60,500.', TKY, 'indicative'),
            ho('ho-tk-prem', 'st-tokyo', 'Fantasy Springs Hotel or Hotel MiraCosta (inside DisneySea)', 'on-site', 'premium', m(500, 'USD'), m(123400, 'JPY'),
               'Per night. Fantasy Springs Hotel from USD 500 to 650. Hotel MiraCosta JPY 122,000 to 123,400. The original page called MiraCosta the only hotel inside a Disney park worldwide. That is wrong for Tokyo: DisneySea has two. "Worldwide" was not checked.',
               TKY + ' ; https://www.tokyodisneyresort.jp/en/hotel/fsh.html', 'indicative'),
            ho('ho-sh-off', 'st-shanghai', 'Off-site hotel with park shuttle', 'off-site', 'budget', m(268, 'CNY'), m(452, 'CNY'),
               'Per night, room for two. CNY 268 to 452.', SHA, 'indicative'),
            ho('ho-sh-ts', 'st-shanghai', 'Shanghai Disney Resort Toy Story Hotel', 'on-site', 'mid', m(202, 'USD'), m(2506, 'CNY'),
               'Per night. Two sources conflict by about 2x: USD 202 on one site, CNY 2,506 on another. Treat the range as a guess until a booking page is checked.',
               'https://www.klook.com/en-US/hotels/detail/588255-toy-story-hotel-/', 'unverified'),
            ho('ho-sh-sdl', 'st-shanghai', 'Shanghai Disneyland Hotel or Enchanted Star (as named in the source)', 'on-site', 'premium', m(4006, 'CNY'), m(4033, 'CNY'),
               'Per night. CNY 4,006 (Disneyland Hotel) and CNY 4,033 (Enchanted Star).', SHA, 'indicative'),
            ho('ho-hk-off', 'st-hongkong', 'Off-site: third-party near the park to mid-range city hotel', 'off-site', 'budget', m(554, 'HKD'), m(1199, 'HKD'),
               'Per night. Third-party hotel near the park HKD 554. Mid-range city double HKD 1,199.',
               'https://zh.hotels.com/en/de1718120/hotels-near-hong-kong-disneyland-resort-station-lantau-hong-kong-sar/ ; https://www.budgetyourtrip.com/hong-kong', 'indicative'),
            ho('ho-hk-mid', 'st-hongkong', 'Hong Kong Disney hotel, promotional standard room', 'on-site', 'mid', m(1170, 'HKD'), m(2087, 'HKD'),
               'Per night. Promotional room from HKD 1,170. With breakfast for two from HKD 2,087. Offers were live on 2026-12-08; the 2028 level is unknown. The flagship Hong Kong Disneyland Hotel was reported closed from 12 Oct 2026 with no reopening date found.', HKO, 'unverified'),
            ho('ho-hk-prem', 'st-hongkong', 'Hong Kong Disney hotel, upper promotional range', 'on-site', 'premium', m(1330, 'HKD'), m(2087, 'HKD'),
               'Per night. HKD 1,330 to 2,087 (room, or with breakfast for two). Same offer page as the mid option.', HKO, 'unverified')
        ],
        // Flights. Fares are per person. Leg 1 is priced as the open-jaw stand-in for London to Tokyo and Hong Kong to London, and leg 4 is included in it.
        flights: [
            { id: 'fl-1', from: 'London Heathrow (LHR)', to: 'Tokyo (HND or NRT)', depDate: '2028-10-21', depTime: '19:00', depTz: 'Europe/London',
              arrDate: '2028-10-22', arrTime: '16:30', arrTz: 'Asia/Tokyo', airline: '', flightNo: '', optionId: 'fo-lh-prem', booking: 'idea', actual: null, bundledWith: null,
              notes: 'Times are placeholders for an evening departure that lands on the afternoon of 22 Oct. Nothing is booked. The original page listed a 09:30 BA departure, which clashed with the itinerary and could not be confirmed, so it was dropped. Non-stop service exists (BA, JAL, ANA; 13h25 to 14h15).' },
            { id: 'fl-2', from: 'Tokyo (HND)', to: 'Shanghai (PVG)', depDate: '2028-10-28', depTime: '10:00', depTz: 'Asia/Tokyo',
              arrDate: '2028-10-28', arrTime: '12:30', arrTz: 'Asia/Shanghai', airline: '', flightNo: '', optionId: 'fo-ts-typ', booking: 'idea', actual: null, bundledWith: null,
              notes: 'Placeholder times. Non-stop flights take about 3h05 to 4h00. Airline list not verified.' },
            { id: 'fl-3', from: 'Shanghai (PVG)', to: 'Hong Kong (HKG)', depDate: '2028-11-03', depTime: '11:00', depTz: 'Asia/Shanghai',
              arrDate: '2028-11-03', arrTime: '13:20', arrTz: 'Asia/Hong_Kong', airline: '', flightNo: '', optionId: 'fo-sh-typ', booking: 'idea', actual: null, bundledWith: null,
              notes: 'Placeholder times. Non-stop flights take about 2h10 to 2h35.' },
            { id: 'fl-4', from: 'Hong Kong (HKG)', to: 'London Heathrow (LHR)', depDate: '2028-11-10', depTime: '13:00', depTz: 'Asia/Hong_Kong',
              arrDate: '2028-11-10', arrTime: '19:00', arrTz: 'Europe/London', airline: '', flightNo: '', optionId: null, booking: 'idea', actual: null, bundledWith: 'fl-1',
              notes: 'Return date decided: depart Fri 10 Nov, the day the Hong Kong hotel stay ends (7 nights from 3 Nov). A daytime departure lands in London the same evening. A late-night departure on 10 Nov would land on 11 Nov, so change the arrival date if you pick one. The original page had both 9 and 10 Nov. Priced inside leg 1 (open-jaw stand-in).' }
        ],
        flightOptions: [
            fo('fo-lh-econ', 'fl-1', 'economy', 'London to Tokyo return fares (stand-in return fare, not a quote)', 460, 933,
               'GBP per person. From GBP 460 (cheapest seen on one site for 23 Nov 2026) to GBP 933 (JAL from). Cabin was not stated in the sources, so economy is assumed. No Oct/Nov 2028 fare is on sale. No open-jaw quote was found.',
               'https://www.flightsfinder.com/en-gb/flights-japan ; https://www.jal.co.jp/flights/en-gb/flights-from-london-to-tokyo', 'indicative'),
            fo('fo-lh-prem', 'fl-1', 'premium economy', 'Hong Kong to London return sample (stand-in return fare, not a quote)', 1682, 1731,
               'GBP per person. Cathay GBP 1,682 to 1,726, BA GBP 1,731. Sample dates 21 to 29 Oct, year not stated (probably 2027). No London to Tokyo premium economy fare was found.',
               'https://www.airlineratings.com/articles/cathay-pacific-vs-british-airways-which-airline-wins-hong-kong-to-london', 'indicative'),
            fo('fo-lh-bus', 'fl-1', 'business', 'Hong Kong to London return sample (stand-in return fare, not a quote)', 4617, 5402,
               'GBP per person. Cathay GBP 4,617, BA GBP 5,402. Same sample as the premium economy row.',
               'https://www.airlineratings.com/articles/cathay-pacific-vs-british-airways-which-airline-wins-hong-kong-to-london', 'indicative'),
            fo('fo-ts-low', 'fl-2', 'economy', 'Tokyo to Shanghai, lowest fares seen', 115, 419,
               'GBP per person, one way. Skyscanner from USD 150 (GBP 115) up to JAL from JPY 87,320 (GBP 419). Wide spread between cheapest seen and typical.',
               'https://www.kayak.com/flight-routes/Tokyo-Haneda-HND/Shanghai-Pu-Dong-PVG', 'indicative'),
            fo('fo-ts-typ', 'fl-2', 'economy', 'Tokyo to Shanghai, typical fares', 419, 585,
               'GBP per person, one way. JAL from GBP 419 to Priceline typical USD 760 (GBP 585).',
               'https://www.priceline.com/flight-routes/en-us/HND/PVG/flights-from-tokyo-haneda-airport-to-shanghai-pudong-international-airport.ssp', 'indicative'),
            fo('fo-ts-prem', 'fl-2', 'premium economy', 'Tokyo to Shanghai, premium economy', null, null, 'No fare found.', 'n/a', 'unverified'),
            fo('fo-ts-bus', 'fl-2', 'business', 'Tokyo to Shanghai, business', null, null, 'No fare found.', 'n/a', 'unverified'),
            fo('fo-sh-low', 'fl-3', 'economy', 'Shanghai to Hong Kong, lowest fares seen', 70, 289,
               'GBP per person, one way. Kiwi from USD 91 (GBP 70) to Omio average same-day USD 375 (GBP 289).',
               'https://www.omio.com/flights/shanghai/hong-kong-okl8e', 'indicative'),
            fo('fo-sh-typ', 'fl-3', 'economy', 'Shanghai to Hong Kong, typical fares', 82, 289,
               'GBP per person, one way. Omio USD 106 (GBP 82) to Omio average same-day USD 375 (GBP 289).',
               'https://www.omio.com/flights/shanghai/hong-kong-okl8e ; https://www.directflights.com/HKG-SHA', 'indicative'),
            fo('fo-sh-prem', 'fl-3', 'premium economy', 'Shanghai to Hong Kong, premium economy', null, null, 'No fare found.', 'n/a', 'unverified'),
            fo('fo-sh-bus', 'fl-3', 'business', 'Shanghai to Hong Kong, business', null, null, 'No fare found. The original page quoted GBP 350 to 600 with no source.', 'n/a', 'unverified')
        ],
        tickets: [
            { id: 'tk-tdl', park: 'Tokyo Disneyland', optionId: 'to-tdl-1', date: '2028-10-23', qty: 2, booking: 'idea', actual: null, notes: 'Monday. Tokyo tickets go on sale 2 months ahead at 14:00 Japan time.' },
            { id: 'tk-tds', park: 'Tokyo DisneySea', optionId: 'to-tds-1', date: '2028-10-24', qty: 2, booking: 'idea', actual: null, notes: '' },
            { id: 'tk-shdl', park: 'Shanghai Disneyland', optionId: 'to-sh-1', date: '2028-10-29', qty: 2, booking: 'idea', actual: null, notes: 'Sunday, so near the top of the price range. Tickets are real-name: bring the original passports. Direct refunds: full if 7+ days before.' },
            { id: 'tk-hkdl', park: 'Hong Kong Disneyland', optionId: 'to-hk-1', date: '2028-11-04', qty: 2, booking: 'idea', actual: null, notes: 'Saturday, so near the top of the price range.' }
        ],
        ticketOptions: [
            to('to-tdl-1', 'Tokyo Disneyland', '1-day', m(7900, 'JPY'), m(12400, 'JPY'),
               'Adult, per person. Date-based price. Official calendar showed JPY 9,900 to 12,400 for sample dates in Dec 2026 and Jan 2027. Range to 20 Jan 2027 JPY 8,900 to 12,400; one guide says from JPY 7,900. Same price at both parks on a given date.',
               'https://www.tokyodisneyresort.jp/en/tds/daily/calendar/20261219 ; https://tdrexplorer.com/tokyo-disneyland-tickets/', 'indicative'),
            to('to-tdl-2', 'Tokyo Disneyland', 'multi-day', m(null, 'JPY'), m(null, 'JPY'),
               'No verified multi-day price. One guide says only 1-day tickets are sold. The original page quoted JPY 17,800 for 2 days with no source.',
               'https://tdrexplorer.com/tokyo-disneyland-tickets/', 'unverified'),
            to('to-tds-1', 'Tokyo DisneySea', '1-day', m(7900, 'JPY'), m(12400, 'JPY'),
               'Adult, per person. Same date-based price as Tokyo Disneyland.',
               'https://www.tokyodisneyresort.jp/en/tds/daily/calendar/20261219 ; https://tdrexplorer.com/tokyo-disneyland-tickets/', 'indicative'),
            to('to-tds-2', 'Tokyo DisneySea', 'multi-day', m(null, 'JPY'), m(null, 'JPY'), 'No verified multi-day price (see Tokyo Disneyland).', 'https://tdrexplorer.com/tokyo-disneyland-tickets/', 'unverified'),
            to('to-sh-1', 'Shanghai Disneyland', '1-day', m(475, 'CNY'), m(799, 'CNY'),
               'Adult, per person, by date (2026 prices). Early Bird from CNY 425 if bought 10+ days ahead.',
               'https://www.wanderinchina.com/destinations/shanghai/disneyland/tickets/ ; https://disneyparknerds.com/how-much-are-tickets-to-disneyland-shanghai/', 'indicative'),
            to('to-sh-2', 'Shanghai Disneyland', '2-day', m(749, 'CNY'), m(1438, 'CNY'),
               'Adult, per person. About 10% off two 1-day tickets. Low is a promotion that started at CNY 749. High is calculated: 2 x CNY 799 less 10%. The original page quoted CNY 718, which is unverified.',
               'https://disneyparknerds.com/how-much-are-tickets-to-disneyland-shanghai/', 'indicative'),
            to('to-hk-1', 'Hong Kong Disneyland', '1-day', m(669, 'HKD'), m(939, 'HKD'),
               'Adult, per person. Four price tiers HKD 669 / 759 / 849 / 939 (2026). The top tier comes from a lower-authority source. HKD 639, used on the original page, is a child/senior price.',
               'https://www.wanderinchina.com/destinations/hongkong/disneyland/tickets/ ; https://chinagotrip.com/destinations/hong-kong/attractions/hong-kong-disneyland', 'indicative'),
            to('to-hk-2', 'Hong Kong Disneyland', '2-day', m(1132, 'HKD'), m(1132, 'HKD'),
               'Adult, per person, regular price (2026). The original page quoted HKD 879, which is a Hong Kong resident offer and does not apply.',
               'https://www.wanderinchina.com/destinations/hongkong/disneyland/tickets/', 'indicative')
        ],
        extras: makeDefaultExtras(),
        // Package definitions. Each package picks one flight option per leg and one hotel option per stay. Tickets follow the ticket list in every package.
        packages: {
            budget: { label: 'Budget', flights: { 'fl-1': 'fo-lh-econ', 'fl-2': 'fo-ts-low', 'fl-3': 'fo-sh-low' }, hotels: { 'st-tokyo': 'ho-tk-off', 'st-shanghai': 'ho-sh-off', 'st-hongkong': 'ho-hk-off' }, foodTier: 'budget' },
            mid: { label: 'Mid', flights: { 'fl-1': 'fo-lh-prem', 'fl-2': 'fo-ts-typ', 'fl-3': 'fo-sh-typ' }, hotels: { 'st-tokyo': 'ho-tk-ts', 'st-shanghai': 'ho-sh-ts', 'st-hongkong': 'ho-hk-mid' }, foodTier: 'mid' },
            premium: { label: 'Premium', flights: { 'fl-1': 'fo-lh-bus', 'fl-2': 'fo-ts-typ', 'fl-3': 'fo-sh-typ' }, hotels: { 'st-tokyo': 'ho-tk-prem', 'st-shanghai': 'ho-sh-sdl', 'st-hongkong': 'ho-hk-prem' }, foodTier: 'premium' }
        },
        itinerary: [
            day(1, '2028-10-21', 'Fly London to Tokyo', 'Depart Heathrow on an evening flight (placeholder 19:00). Sleep on the plane. The night of 21 Oct is spent in the air, not in a hotel.'),
            day(2, '2028-10-22', 'Arrive Tokyo', 'Land late afternoon (placeholder 16:30). Transfer to the hotel near Maihama. Early night.'),
            day(3, '2028-10-23', 'Tokyo Disneyland', 'Full day at Tokyo Disneyland. Ideas: Enchanted Tale of Beauty and the Beast, Pooh\u2019s Hunny Hunt, Baymax. Evening parade and fireworks. Paid Premier Access is bought in the app.'),
            day(4, '2028-10-24', 'Tokyo DisneySea', 'Full day at DisneySea. Ideas: Fantasy Springs (Frozen, Rapunzel, Peter Pan), Soarin\u2019, Journey to the Center of the Earth.'),
            day(5, '2028-10-25', 'Optional: second DisneySea day', 'Needs another ticket, which is not in the default budget. Otherwise a rest day around Maihama and Ikspiari.'),
            day(6, '2028-10-26', 'Tokyo city day', 'Shibuya, Harajuku, Akihabara.'),
            day(7, '2028-10-27', 'Tokyo city day 2', 'Asakusa (Senso-ji), Tsukiji Outer Market, Ginza. Last evening in Tokyo. Check out is on the 28th.'),
            day(8, '2028-10-28', 'Fly Tokyo to Shanghai', 'Morning flight (placeholder 10:00), about 3 to 4 hours. Check in at the hotel. Evening walk on the Bund. China visa-free entry (30 days) is published to 31 Dec 2028.'),
            day(9, '2028-10-29', 'Shanghai Disneyland', 'Full day at Shanghai Disneyland. Ideas: TRON, Pirates of the Caribbean, Zootopia: Hot Pursuit, Soarin\u2019. Sunday, so expect higher prices and crowds. Bring original passports for the real-name tickets.'),
            day(10, '2028-10-30', 'Optional: second Shanghai Disneyland day', 'Needs another ticket, which is not in the default budget. Otherwise start on the city.'),
            day(11, '2028-10-31', 'Shanghai city day', 'Yu Garden, French Concession, Nanjing Road. It is Halloween, so expect themed events.'),
            day(12, '2028-11-01', 'Shanghai city day 2', 'Shanghai Tower observation deck, Tianzifang, local food.'),
            day(13, '2028-11-02', 'Shanghai flex day', 'Revisit favourites or rest. Pack for Hong Kong.'),
            day(14, '2028-11-03', 'Fly Shanghai to Hong Kong', 'Flight (placeholder 11:00), about 2h30. Check in. Evening: Victoria Harbour.'),
            day(15, '2028-11-04', 'Hong Kong Disneyland', 'Full day. Ideas: World of Frozen, Mystic Manor, Big Grizzly Mountain. Saturday, so expect higher prices.'),
            day(16, '2028-11-05', 'Optional: second Hong Kong Disneyland day', 'Needs another ticket, which is not in the default budget. Otherwise rest or explore Lantau.'),
            day(17, '2028-11-06', 'Hong Kong city day', 'Victoria Peak, Star Ferry, Temple Street Night Market. Dim sum lunch.'),
            day(18, '2028-11-07', 'Hong Kong city day 2', 'Big Buddha and Ngong Ping 360, Tai O fishing village.'),
            day(19, '2028-11-08', 'Hong Kong flex day', 'Shopping in Mong Kok or Causeway Bay, food, or Ocean Park.'),
            day(20, '2028-11-09', 'Last full day in Hong Kong', 'Final shopping and sightseeing. Pack. Last evening meal at the hotel area. Sleep in the hotel (7th night).'),
            day(21, '2028-11-10', 'Check out and fly Hong Kong to London', 'Check out, store bags if needed, fly home on a daytime flight (placeholder 13:00) landing in London that evening. If you choose a late-night flight, it lands on 11 Nov.')
        ],
        checklistGroups: ['6 months before', '3 months before', '1 month before', '1 week before'],
        checklist: [
            ck('ck-flights', '6 months before', 'Choose cabin and book flights (London to Tokyo, Tokyo to Shanghai, Shanghai to Hong Kong, Hong Kong to London)'),
            ck('ck-tokyo-hotel', '6 months before', 'Choose and book the Tokyo hotel (on-site or off-site)'),
            ck('ck-insurance', '6 months before', 'Get travel insurance covering Japan, China and Hong Kong'),
            ck('ck-passport', '6 months before', 'Check both passports: valid until at least 28 Apr 2029 for China, with 2 blank pages'),
            ck('ck-nicola-passport', '6 months before', 'Confirm Nicola Ross\u2019s passport nationality and re-check entry rules for it'),
            ck('ck-sh-hotel', '3 months before', 'Book the Shanghai hotel'),
            ck('ck-hk-hotel', '3 months before', 'Book the Hong Kong hotel (check whether the Hong Kong Disneyland Hotel has reopened)'),
            ck('ck-tokyo-tickets', '3 months before', 'Buy Tokyo Disney tickets (on sale 2 months ahead, 14:00 Japan time)'),
            ck('ck-vpn', '3 months before', 'Download a VPN before entering China'),
            ck('ck-alipay', '3 months before', 'Set up Alipay or WeChat Pay for China'),
            ck('ck-esim', '3 months before', 'Order eSIMs'),
            ck('ck-sh-tickets', '1 month before', 'Buy Shanghai Disneyland tickets in both names (real-name tickets)'),
            ck('ck-hk-tickets', '1 month before', 'Buy Hong Kong Disneyland tickets (check whether a park reservation is needed)'),
            ck('ck-apps', '1 month before', 'Download apps (Tokyo Disney Resort app, Shanghai Disney Resort, Hong Kong Disneyland, WeChat)'),
            ck('ck-visa', '1 month before', 'Re-check China visa-free status, whether JESTA is required for Japan, and the China arrival card'),
            ck('ck-packing-list', '1 month before', 'Start the packing list'),
            ck('ck-esim-on', '1 week before', 'Activate eSIMs'),
            ck('ck-maps', '1 week before', 'Download offline maps'),
            ck('ck-cash', '1 week before', 'Get some yen cash'),
            ck('ck-docs', '1 week before', 'Print or save offline copies of bookings and insurance'),
            ck('ck-charge', '1 week before', 'Charge all devices and pack adapters (UK to Japan and China)'),
            ck('ck-pack', '1 week before', 'Pack')
        ],
        openQuestions: [
            { id: 'q-passport', text: 'Nicola Ross\u2019s passport nationality. All entry rules in the Facts tab assume full British citizen passports for both travellers. Visa rules for China, Japan and Hong Kong depend on it.', answer: '', resolved: false },
            { id: 'q-dates', text: 'Confirm or change the dates and route. The recommendation is to keep 21 Oct to 10 Nov 2028 and London, Tokyo, Shanghai, Hong Kong with 6/6/7 nights.', answer: '', resolved: false },
            { id: 'q-tier', text: 'Which tier (Budget, Mid or Premium), and which cabin and hotel level? Mixed choices are possible. Nothing is decided and nothing is booked.', answer: '', resolved: false },
            { id: 'q-publish', text: 'Should this site be published anywhere (for example GitHub Pages)? Nothing has been published. Data stays in this browser.', answer: '', resolved: false }
        ]
    };
}

// ---------- read-only reference: facts, sources, verification status ----------
const F = (id, section, title, value, source, status, note) => ({ id: id, section: section, title: title, value: value, source: source, checked: CHECKED, status: status, note: note || '' });
const REFERENCE = {
    checked: CHECKED,
    statusKey: {
        verified: 'Official or government source, or checkable arithmetic.',
        indicative: 'Secondary source, or a published figure for a different year (the year is named).',
        unverified: 'Not found, or sources conflict.'
    },
    gap2028: 'No 2028 ticket prices, fares, hotel rates, park hours, closure days, event dates or exchange rates exist yet. Where a row uses 2026/27 figures, the status is at most indicative.',
    recommendation: {
        verdict: 'Keep 21 Oct to 10 Nov 2028 and the route London, Tokyo, Shanghai, Hong Kong, London with 6/6/7 nights. The planner dates are unchanged.',
        reasons: [
            '21 Oct 2028 is a Saturday and 10 Nov a Friday. Tokyo 22 to 28 Oct is 6 nights, Shanghai 28 Oct to 3 Nov is 6, Hong Kong 3 to 10 Nov is 7. That is 19 hotel nights plus the outbound flight night (verified by calendar).',
            'China visa-free entry for UK passports is published to 31 Dec 2028 and covers 28 Oct to 3 Nov (verified).',
            'China\u2019s Golden Week (1 to 8 Oct 2028) ends 13 days before departure, and no China holiday falls in the Shanghai days (indicative).',
            'Late Oct to early Nov is after the main typhoon months in all three cities. Risk is low but not zero (indicative).',
            'Every leg has non-stop flights, so the route needs no change. The reverse order also has non-stops (indicative).',
            'On the 2026 event pattern, Tokyo falls inside Halloween and finishes before the Tokyo Christmas event. Reversing the order would put Tokyo on 4 to 10 Nov with no seasonal event (indicative; 2028 event dates unverified).'
        ],
        watch: [
            'Tokyo October is the wettest month on average.',
            'Shanghai park day 1 (Sun 29 Oct) and Hong Kong park day 1 (Sat 4 Nov) land on weekends, which carry higher tickets.',
            'JESTA may be required by Oct 2028.',
            'Hong Kong Disneyland Hotel may still be closed.',
            'Half-term may raise the 21 Oct fare.'
        ]
    },
    facts: [
        F('en-cn-visa', 'Entry requirements', 'China visa-free, UK passport', '30 days for tourism, business, family visits and transit, ordinary passport. First granted 17 Feb 2026 to 31 Dec 2026. An extension notice dated 2 Dec 2026 runs to 24:00 Beijing time on 31 Dec 2028. The Shanghai stay (28 Oct to 3 Nov 2028) falls inside it, about two months before expiry. The policy is time-limited and was extended in steps, so it may change again.', 'https://www.gov.uk/foreign-travel-advice/china/entry-requirements ; https://manchester.china-consulate.gov.cn/eng/tzgg/202612/t20261202_12071290.htm', 'verified', 'Verified to 31 Dec 2028. Re-check before booking.'),
        F('en-cn-passport', 'Entry requirements', 'China passport rule', 'Valid at least 6 months after arrival, with 2 blank pages (about 28 Apr 2029 or later).', 'https://www.gov.uk/foreign-travel-advice/china/entry-requirements', 'verified'),
        F('en-cn-card', 'Entry requirements', 'China arrival card', 'Online card available since 20 Nov 2025, or completed on arrival. Whether it applies in Oct 2028 is not published.', 'https://us.china-embassy.gov.cn/eng/lsfw/zj/qz2021/202512/t20251203_11765346.htm', 'indicative', 'Verified for 2026; 2028 unverified.'),
        F('en-cn-reg', 'Entry requirements', 'China hotel registration', 'Police registration within 24 hours. Hotels do it at check-in.', 'https://www.gov.uk/foreign-travel-advice/china/entry-requirements', 'verified'),
        F('en-jp', 'Entry requirements', 'Japan entry', 'Passport valid for the stay, one blank page. Visa for up to 90 days (tourism) granted on arrival.', 'https://www.gov.uk/foreign-travel-advice/japan/entry-requirements', 'verified'),
        F('en-vjw', 'Entry requirements', 'Visit Japan Web', 'Free, optional pre-registration. One QR code per person.', 'https://services.digital.go.jp/en/visit-japan-web/guide', 'verified', 'Optional status comes from secondary guides.'),
        F('en-jesta', 'Entry requirements', 'Japan JESTA e-authorisation', 'Law passed 29 May 2026 for visa-exempt visitors. Start date set by government order, no later than 31 Mar 2029, targeted for fiscal 2028. It may apply to an Oct 2028 trip. Start date not published.', 'https://www.ivisa.com/news/2026-05-29-jp-japan-passes-law-jesta-electronic-travel-authorization', 'indicative', 'Start date unverified.'),
        F('en-hk', 'Entry requirements', 'Hong Kong entry', 'Passport valid at least 1 month after departure. Up to 6 months visa-free for UK citizens. BN(O) passports not accepted.', 'https://www.gov.uk/foreign-travel-advice/hong-kong/entry-requirements', 'verified'),
        F('en-hk-card', 'Entry requirements', 'Hong Kong arrival card', 'Not mentioned by the FCDO. The Immigration Department was not checked.', 'https://www.gov.uk/foreign-travel-advice/hong-kong/entry-requirements', 'unverified'),
        F('en-hk-ecig', 'Entry requirements', 'Hong Kong e-cigarettes', 'Banned to bring in. Public possession illegal from 30 Apr 2026.', 'https://www.gov.uk/foreign-travel-advice/hong-kong/entry-requirements', 'verified'),
        F('h-miracosta', 'Hotels and rides named on the original page', 'Hotel MiraCosta', 'The official Tokyo Disney Resort page places it inside Tokyo DisneySea.', 'https://www.tokyodisneyresort.co.jp/en/hotel/dhm', 'verified', 'Seen in a search snippet; the fetch timed out.'),
        F('h-fantasy', 'Hotels and rides named on the original page', 'Fantasy Springs Hotel', 'Official hotel at DisneySea\u2019s Fantasy Springs (opened 6 Jun 2024). Room types: Grand Chateau (luxury) and Fantasy Chateau (deluxe). The original page did not list it.', 'https://www.tokyodisneyresort.jp/en/hotel/fsh.html ; https://en.wikipedia.org/wiki/Fantasy_Springs', 'verified'),
        F('h-only', 'Hotels and rides named on the original page', 'Claim: MiraCosta is the only hotel inside a Disney park worldwide', 'Wrong as written. DisneySea has two hotels inside the park. "Worldwide" was not checked.', 'https://www.tokyodisneyresort.jp/en/hotel/fsh.html', 'verified', 'Claim contradicted for Tokyo; "worldwide" unverified.'),
        F('r-splash', 'Hotels and rides named on the original page', 'Splash Mountain, Tokyo Disneyland', 'Still the original Song of the South version, the last Splash Mountain in the world. The original page\u2019s "(re-themed)" is wrong. Closed 7 Jan to 4 Feb 2027 for refurbishment. A retheme is reported as wanted, not confirmed. Paid Premier Access JPY 1,500. Status in Oct 2028 unknown.', 'https://www.disneyfanatic.com/last-disney-park-splash-mountain-closure-cj1/ ; https://www.tokyodisneyresort.jp/en/tdl/attraction/detail/162/', 'indicative', 'Secondary source citing the official page; 2028 unverified.'),
        F('r-zootopia', 'Hotels and rides named on the original page', 'Zootopia: Hot Pursuit, Shanghai', 'Zootopia land and ride opened 20 Dec 2023. The original page\u2019s "Newest ride (2024)" is wrong.', 'https://english.pudong.gov.cn/2023-11/02/c_941317.htm ; https://wdwnt.com/2023/12/ZOOTOPIA-LAND-AT-SHANGHAI-DISNEYLAND-OPENED/', 'verified'),
        F('h-hkdl-hotel', 'Hotels and rides named on the original page', 'Hong Kong Disneyland Hotel (flagship)', 'Reported closed for stays from 12 Oct 2026. Reopening date not found. The original page lists it.', 'https://disneyparknerds.com/which-hong-kong-disneyland-hotel-is-best/', 'unverified', 'Unverified for Nov 2028.'),
        F('t-tokyo-price', 'Park tickets, age and ID rules', 'Tokyo Disneyland and DisneySea adult 1-day price', 'Date-based, same at both parks on a given date. Official calendar: JPY 10,900 (9 Dec 2026), 12,400 (19 Dec 2026), 11,900 (31 Dec 2026), 9,900 (19 Jan 2027). Range to 20 Jan 2027 JPY 8,900 to 12,400 (one guide says from 7,900). On sale 2 months ahead, 14:00 Japan time.', 'https://www.tokyodisneyresort.jp/en/tds/daily/calendar/20261219 ; https://tdrexplorer.com/tokyo-disneyland-tickets/', 'indicative', 'Official dates verified; range is 2026/27.'),
        F('t-tokyo-age', 'Park tickets, age and ID rules', 'Tokyo age bands', 'Adult 18+, Junior 12 to 17 (from about JPY 7,400), Child 4 to 11 (from about JPY 5,300), 3 and under free. Only adult prices apply to this trip.', 'https://disneyparknerds.com/tokyo-disneysea-ticket-price/', 'indicative'),
        F('t-tokyo-multi', 'Park tickets, age and ID rules', 'Tokyo multi-day tickets', 'One guide says only 1-day tickets are sold. The original page\u2019s "2-day JPY 17,800" is unverified.', 'https://tdrexplorer.com/tokyo-disneyland-tickets/', 'unverified'),
        F('t-tokyo-id', 'Park tickets, age and ID rules', 'Tokyo ticket format and ID', 'Digital tickets (app or QR), no park reservation. No passport check found. Foreign cards sometimes fail on the official site.', 'https://tdrexplorer.com/tokyo-disneyland-tickets/', 'indicative', 'The official ticket age/ID page timed out.'),
        F('t-sh-price', 'Park tickets, age and ID rules', 'Shanghai Disneyland adult 1-day price', 'CNY 475 to 799 by date (2026). Early Bird from CNY 425 if bought 10+ days ahead.', 'https://www.wanderinchina.com/destinations/shanghai/disneyland/tickets/ ; https://disneyparknerds.com/how-much-are-tickets-to-disneyland-shanghai/', 'indicative', '2026 prices.'),
        F('t-sh-2day', 'Park tickets, age and ID rules', 'Shanghai 2-day ticket', 'About 10% off two 1-day tickets. A promotion started at CNY 749. The original page\u2019s CNY 718 is unverified.', 'https://disneyparknerds.com/how-much-are-tickets-to-disneyland-shanghai/', 'indicative'),
        F('t-sh-id', 'Park tickets, age and ID rules', 'Shanghai age and ID', 'Child 3 to 11, senior 60+, under 3 free. Real-name tickets: passport name and number must match, bring the original passport. Direct refunds (from 12 Jan 2026): full if 7+ days before, CNY 80 per ticket 1 to 6 days before, none on the day.', 'https://www.wanderinchina.com/destinations/shanghai/disneyland/tickets/', 'indicative'),
        F('t-hk-price', 'Park tickets, age and ID rules', 'Hong Kong Disneyland adult 1-day price', 'Four tiers HKD 669 / 759 / 849 / 939. Child/senior HKD 499 / 569 / 639 / 705. The original page\u2019s HKD 639 is a child/senior price.', 'https://www.wanderinchina.com/destinations/hongkong/disneyland/tickets/ ; https://chinagotrip.com/destinations/hong-kong/attractions/hong-kong-disneyland', 'indicative', '2026 prices. The HKD 939 top tier is from a lower-authority source.'),
        F('t-hk-2day', 'Park tickets, age and ID rules', 'Hong Kong 2-day ticket', 'Regular HKD 1,132 adult. The original page\u2019s HKD 879 is a Hong Kong-resident-only offer and does not apply.', 'https://www.wanderinchina.com/destinations/hongkong/disneyland/tickets/', 'indicative'),
        F('t-hk-id', 'Park tickets, age and ID rules', 'Hong Kong age and ID', 'Child 3 to 11, senior 60+, under 3 free. Official-site tickets bought from 11 Nov 2026 include a park reservation. Others may need one (up to 90 days ahead). No passport check found.', 'https://www.hongkongdisneyland.com/faq/online-ticket-sales/buying-ticket-online/', 'indicative'),
        F('pa-tokyo', 'Priority access', 'Tokyo Disney Premier Access', 'Paid, bought in the app after entering the park. About JPY 1,000 to 3,000 per ride (Beauty and the Beast 2,500, Splash 1,500, DisneySea Frozen 2,500). Shows and parades 2,500; seasonal parade 3,500. The free Priority Pass ended 31 Aug 2026, so the original page\u2019s Priority Pass tips are out of date. Free Standby Pass and Entry Request lottery remain. Not in the budget.', 'https://www.neverendingvoyage.com/tokyo-disney-premier-access/ ; https://www.disneytouristblog.com/paid-premier-access-fully-replacing-free-fastpass-successor-at-tokyo-disneyland-disneysea/', 'indicative', 'Late 2026; 2028 unverified.'),
        F('pa-sh', 'Priority access', 'Shanghai Disney Premier Access', 'Paid, per ride (about CNY 140+) or in sets (from CNY 435). Early Park Entry bundle with ticket from CNY 674. Zootopia: Hot Pursuit is in the sets. Not in the budget.', 'https://yourdisney.asia/planning/shanghai-disneyland-disney-premier-access-guide/ ; https://www.shanghaidisneyresort.com/en/experience/tour/vip-premier-access', 'indicative', '2026/27, unofficial guide.'),
        F('pa-hk', 'Priority access', 'Hong Kong Disney Premier Access', 'Paid, does not include admission. Single ride from HKD 89, 3-pack from HKD 199 (unofficial guide). Parade pass from HKD 99 (official snippet). Early Park Entry HKD 199 per person, not automatic with a hotel stay. Not in the budget.', 'https://www.hongkongdisneyland.com/offers-discounts/disney-premier-access-friendtastic/ ; https://yourdisney.asia/planning/hong-kong-disneyland-disney-premier-access-guide/', 'indicative', '2026.'),
        F('ph-tokyo', 'Park hours and closures', 'Tokyo hours and closures', 'Typically 9:00 to 21:00 on official calendar snippets (9:00 to 18:30 on one day). Open daily in normal operation (secondary source). Nothing for Oct/Nov 2028.', 'https://www.tokyodisneyresort.jp/en/tdl/monthly/calendar.html ; https://www.tickets-tokyo.com/fr/disney-resort/opening-hours/', 'indicative', '2026/27.'),
        F('ph-sh', 'Park hours and closures', 'Shanghai hours and closure days', 'Not found. The original page\u2019s "8:30 to 21:30 (Oct)" is unchecked.', 'n/a', 'unverified'),
        F('ph-hk', 'Park hours and closures', 'Hong Kong hours and closures', 'Hours 10:00 to 20:30 in one snapshot, 10:30 to 20:30 in another, varying by day. No full-day closure found. Partial evening closures for private events in 2026 (for example 10 and 11 Oct 2026). Nothing for 2028.', 'https://www.thrill-data.com/park-hours/hong-kong-disneyland ; https://www.hongkongdisneyland.com/en-ca/calendars/day/', 'indicative', 'Undated snapshot; 2028 unverified.'),
        F('ph-all', 'Park hours and closures', 'Refurbishment or closures, 21 Oct to 10 Nov 2028', 'None published. Tokyo publishes by fiscal year and FY2028 is not out. Nearby: Splash Mountain closed 7 Jan to 4 Feb 2027. Tokyo Disneyland "Sugar Rush: Sweet Rescue" opens 15 Apr 2027.', 'https://wdwnt.com/2026/11/tokyo-disney-resort-announces-fy-2027-schedule-featuring-wreck-it-ralph-attraction-new-stage-show/', 'unverified'),
        F('ev-tokyo-hw', 'Events, holidays and weather', 'Tokyo Disney Halloween', '2026: 16 Sep to 31 Oct (adult costumes allowed 16 to 31 Oct only). 2027: 2 Sep to 31 Oct. If 2028 follows, the Tokyo days (22 to 28 Oct) fall inside the event.', 'https://www.olc.co.jp/en/news/news_tdr/20260713_01e/main/0/link/20260713_01e.pdf', 'indicative', '2026 verified; 2027 indicative; 2028 unverified.'),
        F('ev-tokyo-xmas', 'Events, holidays and weather', 'Tokyo Disney Christmas', '2026: 11 Nov to 25 Dec, starting the day after the return date.', 'https://www.olc.co.jp/en/news/news_tdr/20260909_01e/main/0/link/20260909_01e.pdf', 'indicative', '2026 pattern.'),
        F('ev-sh-hw', 'Events, holidays and weather', 'Shanghai Disney Halloween', '2026: 4 Oct to 1 Nov, with Spook-tacular Days 16 to 18, 23 to 25 and 29 Oct to 1 Nov.', 'https://hauntedattractionnetwork.com/shanghai-disneyland-halloween/', 'indicative', '2026 pattern.'),
        F('ev-hk-hw', 'Events, holidays and weather', 'Hong Kong Disney Halloween Time', '2026: 18 Sep to 1 Nov. Christmas from 17 Nov 2026 (official press room); another site says 20 Nov, so that date conflicts. A 3 to 10 Nov stay falls between the two in the 2026 pattern.', 'https://news.hongkongdisneyland.com/en/gather-the-wickedest-fun-squad-as-disney-halloween-time-takes-over-hong-kong-disneyland-resort/', 'indicative', 'Halloween dates verified (2026); Christmas start unverified (conflict).'),
        F('ev-golden', 'Events, holidays and weather', 'China Golden Week 2028', '1 to 8 Oct 2028, ending 13 days before departure. No China holiday found 28 Oct to 3 Nov.', 'https://www.travelchinaguide.com/intro/festival/national.htm ; https://www.timeanddate.com/holidays/china/2028', 'indicative', 'The State Council usually confirms late in the preceding year.'),
        F('ev-hols', 'Events, holidays and weather', 'Hong Kong and Japan holidays', 'Chung Yeung Thu on 26 Oct 2028 (while in Tokyo). Culture Day in Japan on Fri 3 Nov 2028 (while in Shanghai and Hong Kong).', 'https://www.timeanddate.com/holidays/hong-kong/2028 ; https://www.timeanddate.com/holidays/japan/2028', 'indicative'),
        F('ev-halfterm', 'Events, holidays and weather', 'UK autumn half-term 2028', 'Not published. One draft council calendar ends term on 20 Oct 2028, putting half-term from Mon 23 Oct. Outbound Saturday 21 Oct may carry higher fares.', 'https://www.nottinghamshire.gov.uk/care/adult-social-care/education/school-holidays-and-closures/consultation-on-school-term-time-dates', 'unverified'),
        F('ev-weather', 'Events, holidays and weather', 'Weather, late Oct to early Nov', 'Tokyo Oct normal 22.0/14.8 C, rain 234.8 mm (wettest month); Nov 16.7/8.8 C, 96.3 mm; 3.3 typhoon approaches a year, October 0.7. Shanghai about 15 to 20 C, typhoons mainly July to September. Hong Kong Oct rain normal 120.3 mm, Nov 39.3 mm; Nov 2024 had three cyclone episodes and 5x normal rain.', 'https://japanactivity.com/tokyo-weather-by-month ; https://www.travelchinaguide.com/cityguides/shanghai/autumn.htm ; https://www.hko.gov.hk/en/wxinfo/pastwx/mws2024/mws202411.htm', 'indicative', 'Hong Kong rainfall verified (HKO); Tokyo and Shanghai indicative.'),
        F('ev-crowd', 'Events, holidays and weather', '2028 crowd levels', 'No crowd calendar exists.', 'n/a', 'unverified'),
        F('fl-direct', 'Flights', 'Non-stop service', 'London to Tokyo Haneda: BA, JAL, ANA; about 35 weekly; 13h25 to 14h15. Hong Kong to London: Cathay and BA; 42 weekly; 13h55 to 14h50. Tokyo to Shanghai (about 3h05 to 4h00) and Shanghai to Hong Kong (about 2h10 to 2h35) both exist.', 'https://www.directflights.com/LHR-HND ; https://www.directflights.com/HKG-LHR ; https://www.directflights.com/NRT-PVG ; https://www.directflights.com/HKG-SHA', 'indicative', 'Current schedule; airline list for the short legs unverified.'),
        F('fl-cabins', 'Flights', 'Cabin fares by leg', 'Fares are 2026/27 "from" prices seen on 2026-12-08. No Oct/Nov 2028 fare is on sale. No fares by cabin were found for London to Tokyo, Tokyo to Shanghai or Shanghai to Hong Kong premium cabins. The original page\u2019s figures (GBP 500 to 700 economy, 1,100 to 1,600 premium economy, 3,200 to 5,200 business) are unsourced.', 'n/a', 'unverified'),
        F('fl-openjaw', 'Flights', 'Open-jaw quote', 'No multi-city quote (London to Tokyo, Hong Kong to London) was found. The planner uses return fares as a stand-in (stand-in return fare, not a quote).', 'n/a', 'unverified'),
        F('fl-times', 'Flights', 'Airline times on the original page', 'Examples such as BA 09:30 could not be confirmed and clashed with the itinerary. They are removed. Times in the planner are placeholders.', 'n/a', 'unverified'),
        F('b-assume', 'Budget assumptions', 'How the package totals are built', 'Every price is a 2026/27 figure seen on 2026-12-08, converted at the rates in the Budget tab, so all totals are indicative and none is a 2028 price. One room for two, 6/6/7 nights. Four park days, one adult 1-day ticket each per person. Premier Access, airport transfers, rail passes and in-park meals are not included. Local transport and food use traveller-reported daily averages per person. Contingency is a planning assumption of 10%, not a sourced figure.', 'https://www.budgetyourtrip.com/japan ; https://www.budgetyourtrip.com/china ; https://www.budgetyourtrip.com/hong-kong', 'indicative', 'Daily averages come from small traveller samples; China is a national figure, not Shanghai.')
    ],
    unverified: [
        'All 2028 fares, flight timetables and seat availability; cabin-level fares for London to Tokyo, Tokyo to Shanghai and Shanghai to Hong Kong; any multi-city quote.',
        'All 2028 ticket prices, park hours, closure days, refurbishments, event and Halloween dates, and crowd levels. Shanghai park hours and closure days were not found for any year.',
        'Whether Splash Mountain at Tokyo Disneyland is still unchanged in Oct 2028.',
        'The "worldwide" part of the MiraCosta claim.',
        'JESTA start date, and whether China\u2019s arrival card applies in 2028.',
        'Hong Kong arrival card (Immigration Department not checked).',
        'Hong Kong Disneyland Hotel reopening; Hong Kong Disney hotel prices outside promotions; Shanghai Toy Story Hotel rate (sources conflict); Hong Kong Christmas start date (17 or 20 Nov 2026).',
        'UK autumn half-term dates for 2028.',
        'Airport-to-park transfers, rail and metro passes, in-park food costs, Premier Access in 2028.',
        'Exchange rates for 2028; November typhoon frequency for Tokyo; official Shanghai climate normals.',
        'Nicola Ross\u2019s nationality.'
    ]
};
