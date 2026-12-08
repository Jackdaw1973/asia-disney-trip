// Single source of truth for the Asia Disney trip planner.
// DEFAULT_DATA (via makeDefaultData) is the starting point for the editable data stored in localStorage.
// REFERENCE is read-only fact data (verified status, source, date checked) and is never stored or exported.
// Figures come from .agents/tasks/facts.md, checked 2026-12-08. No 2028 prices exist yet, so every price is a 2026/27 figure.
const SCHEMA_VERSION = 3;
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
const ITIN_TYPES = ['park', 'city', 'cruise', 'travel'];
// The ticket type a preset chooses for each park: Tokyo has no verified multi-day price, so separate 1-day tickets; Shanghai and Hong Kong 2-day tickets.
const TICKET_KIND = { 'Tokyo Disneyland': '1-day', 'Tokyo DisneySea': '1-day', 'Shanghai Disneyland': '2-day', 'Hong Kong Disneyland': '2-day' };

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
        ex('ex-insurance', 'Travel insurance', 'Cover for Japan, China, Hong Kong and Singapore, including the cruise, for both travellers.', NP),
        ex('ex-baggage', 'Extra baggage', 'Checked bags or excess weight on the flights.', NP),
        ex('ex-sim', 'eSIM or data', 'Mobile data for the four countries.', NP),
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
    const day = (n, date, city, type, overnight, title, desc) => ({ id: 'it-' + String(n).padStart(2, '0'), date: date, city: city, type: type, overnight: overnight, title: title, desc: desc, notes: '' });
    const ck = (id, group, text) => ({ id: id, group: group, text: text, done: false });
    const TKY = 'https://www.neverendingvoyage.com/best-tokyo-disney-hotels/';
    const SHA = 'https://www.eastchinatrip.com/shanghai-disneyland-hotel-guide/';
    const HKO = 'https://www.hongkongdisneyland.com/offers-discounts/two-nights-plus-offer/';
    const SGP = 'https://www.budgetyourtrip.com/singapore';
    const CRU = 'https://www.singaporedisneycruise.com/';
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
            { id: 'st-tokyo', foodTier: 'mid', transportOn: true, city: 'Tokyo', country: 'Japan', cur: 'JPY', nights: 5, shipNights: 0, hotelOptionId: 'ho-tk-ts', booking: 'idea', actual: null, notes: '',
              transport: 2726, transportSource: 'https://www.budgetyourtrip.com/japan',
              food: { budget: [7565, 7565], mid: [7565, 7565], premium: [7565, 7565] }, foodSource: 'https://www.budgetyourtrip.com/japan' },
            { id: 'st-shanghai', foodTier: 'mid', transportOn: true, city: 'Shanghai', country: 'China', cur: 'CNY', nights: 4, shipNights: 0, hotelOptionId: 'ho-sh-ts', booking: 'idea', actual: null, notes: '',
              transport: 107, transportSource: 'https://www.budgetyourtrip.com/china',
              food: { budget: [269, 269], mid: [269, 269], premium: [269, 269] }, foodSource: 'https://www.budgetyourtrip.com/china' },
            { id: 'st-hongkong', foodTier: 'mid', transportOn: true, city: 'Hong Kong', country: 'Hong Kong', cur: 'HKD', nights: 4, shipNights: 0, hotelOptionId: 'ho-hk-mid', booking: 'idea', actual: null, notes: '',
              transport: 68, transportSource: 'https://www.budgetyourtrip.com/hong-kong',
              food: { budget: [173, 422], mid: [422, 422], premium: [422, 982] }, foodSource: 'https://www.budgetyourtrip.com/hong-kong' },
            // Singapore: 3 hotel nights (4, 5 and 9 Nov) plus 3 nights on the ship (6 to 9 Nov, shipNights). Cruise meals are in the fare, so food and transport count the hotel nights only.
            { id: 'st-singapore', foodTier: 'mid', transportOn: true, city: 'Singapore', country: 'Singapore', cur: 'USD', nights: 3, shipNights: 3, hotelOptionId: 'ho-sg-mid', booking: 'idea', actual: null, notes: '',
              transport: 11, transportSource: SGP,
              food: { budget: [19, 47], mid: [47, 47], premium: [47, 119] }, foodSource: SGP }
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
               'Per night. HKD 1,330 to 2,087 (room, or with breakfast for two). Same offer page as the mid option.', HKO, 'unverified'),
            ho('ho-sg-mid', 'st-singapore', 'Singapore, Mid level (mid-range hotel)', 'off-site', 'mid', m(201, 'USD'), m(359, 'USD'),
               'Per night, room for two, USD. Low is the mid-range average (US$201, about \u00a3155). High is the base rate of the upper band (US$359, about \u00a3276), which is the range the report used for the Mid total. The Budget preset also uses this option because there is no budget Singapore hotel. Averages from traveller samples, not rates for these dates.', SGP, 'indicative'),
            ho('ho-sg-high', 'st-singapore', 'Singapore, High level (5-star)', 'off-site', 'premium', m(359, 'USD'), m(430, 'USD'),
               'Per night, room for two, USD. US$359 before about 19% service charge and GST (about \u00a3276) up to about US$430 with them (about \u00a3331). Averages from traveller samples, not rates for these dates.', SGP, 'indicative')
        ],
        // Flights. Fares are per person. Leg 1 is priced as the stand-in return fare for the long-haul pair (London to Tokyo, Singapore to London), and the return flight fl-4 is included in it.
        // Order follows the route: fl-5 (Hong Kong to Singapore) comes before the return flight fl-4.
        flights: [
            { id: 'fl-1', from: 'London Heathrow (LHR)', to: 'Tokyo (HND or NRT)', depDate: '2028-10-21', depTime: '19:00', depTz: 'Europe/London',
              arrDate: '2028-10-22', arrTime: '16:30', arrTz: 'Asia/Tokyo', airline: '', flightNo: '', optionId: 'fo-lh-prem', booking: 'idea', actual: null, bundledWith: null,
              notes: 'Times are placeholders for an evening departure that lands on the afternoon of 22 Oct. Nothing is booked. The original page listed a 09:30 BA departure, which clashed with the itinerary and could not be confirmed, so it was dropped. Non-stop service exists (BA, JAL, ANA; 13h25 to 14h15). The long-haul pair is London to Tokyo out and Singapore to London home; the fare shown for this leg is a stand-in return fare, not an open-jaw quote.' },
            { id: 'fl-2', from: 'Tokyo (HND)', to: 'Shanghai (PVG)', depDate: '2028-10-27', depTime: '10:00', depTz: 'Asia/Tokyo',
              arrDate: '2028-10-27', arrTime: '12:30', arrTz: 'Asia/Shanghai', airline: '', flightNo: '', optionId: 'fo-ts-typ', booking: 'idea', actual: null, bundledWith: null,
              notes: 'Placeholder times. Non-stop flights take about 3h05 to 4h00. Airline list not verified.' },
            { id: 'fl-3', from: 'Shanghai (PVG)', to: 'Hong Kong (HKG)', depDate: '2028-10-31', depTime: '11:00', depTz: 'Asia/Shanghai',
              arrDate: '2028-10-31', arrTime: '13:20', arrTz: 'Asia/Hong_Kong', airline: '', flightNo: '', optionId: 'fo-sh-typ', booking: 'idea', actual: null, bundledWith: null,
              notes: 'Placeholder times. Non-stop flights take about 2h10 to 2h35.' },
            { id: 'fl-5', from: 'Hong Kong (HKG)', to: 'Singapore (SIN)', depDate: '2028-11-04', depTime: '10:00', depTz: 'Asia/Hong_Kong',
              arrDate: '2028-11-04', arrTime: '14:15', arrTz: 'Asia/Singapore', airline: '', flightNo: '', optionId: 'fo-hs-econ', booking: 'idea', actual: null, bundledWith: null,
              notes: 'Placeholder times. Non-stop flights take about 3h45 to 4h15 (Cathay, Scoot and others; airline list not verified). Economy only: no premium economy or business fare was found.' },
            { id: 'fl-4', from: 'Singapore (SIN)', to: 'London Heathrow (LHR)', depDate: '2028-11-10', depTime: '10:30', depTz: 'Asia/Singapore',
              arrDate: '2028-11-10', arrTime: '16:30', arrTz: 'Europe/London', airline: '', flightNo: '', optionId: null, booking: 'idea', actual: null, bundledWith: 'fl-1',
              notes: 'Placeholder times for a daytime flight. The ship docks on Thu 9 Nov (disembark 7 to 10 am) and this flight is the next day, Fri 10 Nov, with no spare day. Departures on this route run from 01:05 to 23:45 depending on the schedule. A 23:45 departure lands on Sat 11 Nov, so book a daytime flight (leave before about 18:00 Singapore time to land on 10 Nov) with a flexible fare. Priced inside leg 1 (stand-in return fare).' }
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
            fo('fo-sh-bus', 'fl-3', 'business', 'Shanghai to Hong Kong, business', null, null, 'No fare found. The original page quoted GBP 350 to 600 with no source.', 'n/a', 'unverified'),
            fo('fo-hs-econ', 'fl-5', 'economy', 'Hong Kong to Singapore, economy, one way', 82, 110,
               'GBP per person, one way. Non-stop 3h45 to 4h15. From US$107 (Omio, Cathay) and Scoot from US$109 up to Kayak from US$143, about GBP 82 to 110. The same-day average (US$497) is not used. Economy only in every tier: no premium economy or business fare was found.',
               'https://www.directflights.com/HKG-SIN ; https://www.omio.com/flights/hong-kong/singapore-urv4j ; https://www.kayak.com/flight-routes/Hong-Kong-Intl-HKG/Singapore-Changi-SIN', 'indicative')
        ],
        // Park days: Tokyo 3 one-day tickets (1 Disneyland, 2 DisneySea), Shanghai 2 days, Hong Kong 2 days. Tokyo has no verified multi-day price.
        tickets: [
            { id: 'tk-tdl', park: 'Tokyo Disneyland', optionId: 'to-tdl-1', date: '2028-10-23', qty: 2, booking: 'idea', actual: null, notes: 'Monday. Tokyo tickets go on sale 2 months ahead at 14:00 Japan time.' },
            { id: 'tk-tds', park: 'Tokyo DisneySea', optionId: 'to-tds-1', date: '2028-10-24', qty: 2, booking: 'idea', actual: null, notes: 'Day 1 of 2 at DisneySea (separate 1-day tickets).' },
            { id: 'tk-tds-2', park: 'Tokyo DisneySea', optionId: 'to-tds-1', date: '2028-10-25', qty: 2, booking: 'idea', actual: null, notes: 'Day 2 of 2 at DisneySea (separate 1-day tickets).' },
            { id: 'tk-shdl', park: 'Shanghai Disneyland', optionId: 'to-sh-2', date: '2028-10-29', qty: 2, booking: 'idea', actual: null, notes: '2-day ticket, Sun 29 and Mon 30 Oct. Sunday is a weekend, so near the top of the price range. Tickets are real-name: bring the original passports. Direct refunds: full if 7+ days before.' },
            { id: 'tk-hkdl', park: 'Hong Kong Disneyland', optionId: 'to-hk-2', date: '2028-11-01', qty: 2, booking: 'idea', actual: null, notes: '2-day ticket, Wed 1 and Thu 2 Nov (both weekdays).' }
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
        // Disney Adventure cruise. REFERENCE FIGURES ONLY: Disney has not put any 2028 sailing on sale (latest on sale Thu 30 Dec 2027). The sailing date follows the 2027 weekday pattern
        // (3-night every Monday) and the fares are 2026/27 lowest published fares, so the sailing date and both fares are editable for when 2028 sailings are published.
        // Fares are USD for the cabin (two adults sharing), including taxes, port fees and government charges, before gratuities. 3-night sailings only. No inside cabin.
        cruise: { id: 'cruise', ship: 'Disney Adventure', port: 'Marina Bay Cruise Centre, Singapore', sailDate: '2028-11-06', nights: 3, cur: 'USD', gratuityPerNight: 16, highMultiplier: 1.5,
                  optionId: 'cr-ov', booking: 'idea', actual: null, notes: '' },
        cruiseOptions: [
            { id: 'cr-ov', cabin: 'Oceanview', fare: 1318, note: 'Lowest published fare for two adults sharing an oceanview stateroom, 3 nights, incl. taxes, port fees and government charges, before gratuities (US$1,318, 2026/27, about \u00a31,014). Gratuities are added at US$16 per guest per night. High case = 1.5 x fare + gratuities, an illustrative planning allowance, not a price. Not date-specific and not a 2028 fare.',
              source: CRU, checked: CHECKED, verification: 'indicative' },
            { id: 'cr-ve', cabin: 'Verandah', fare: 1438, note: 'Lowest published fare for two adults sharing a verandah stateroom, 3 nights, incl. taxes, port fees and government charges, before gratuities (US$1,438, 2026/27, about \u00a31,107). Gratuities are added at US$16 per guest per night. High case = 1.5 x fare + gratuities, an illustrative planning allowance, not a price. Not date-specific and not a 2028 fare.',
              source: CRU, checked: CHECKED, verification: 'indicative' }
        ],
        extras: makeDefaultExtras(),
        // Package definitions. Each package picks one flight option per leg, one hotel option per stay and one cabin. Tickets follow the ticket list (see TICKET_KIND for what a preset chooses).
        packages: {
            budget: { label: 'Budget', flights: { 'fl-1': 'fo-lh-econ', 'fl-2': 'fo-ts-low', 'fl-3': 'fo-sh-low', 'fl-5': 'fo-hs-econ' }, hotels: { 'st-tokyo': 'ho-tk-off', 'st-shanghai': 'ho-sh-off', 'st-hongkong': 'ho-hk-off', 'st-singapore': 'ho-sg-mid' }, cruise: 'cr-ov', foodTier: 'budget' },
            mid: { label: 'Mid', flights: { 'fl-1': 'fo-lh-prem', 'fl-2': 'fo-ts-typ', 'fl-3': 'fo-sh-typ', 'fl-5': 'fo-hs-econ' }, hotels: { 'st-tokyo': 'ho-tk-ts', 'st-shanghai': 'ho-sh-ts', 'st-hongkong': 'ho-hk-mid', 'st-singapore': 'ho-sg-mid' }, cruise: 'cr-ov', foodTier: 'mid' },
            premium: { label: 'Premium', flights: { 'fl-1': 'fo-lh-bus', 'fl-2': 'fo-ts-typ', 'fl-3': 'fo-sh-typ', 'fl-5': 'fo-hs-econ' }, hotels: { 'st-tokyo': 'ho-tk-prem', 'st-shanghai': 'ho-sh-sdl', 'st-hongkong': 'ho-hk-prem', 'st-singapore': 'ho-sg-high' }, cruise: 'cr-ve', foodTier: 'premium' }
        },
        // Option B3 from the cruise report (section 2.2): 21 days, Sat 21 Oct to Fri 10 Nov 2028. Types: park, city, cruise, travel. Dates are editable (the first flight's date moves them all).
        // Every cruise day is a reference: the sailing date follows the 2027 Monday pattern and 2028 sailings are not on sale.
        itinerary: [
            day(1, '2028-10-21', 'London to Tokyo', 'travel', 'On the plane', 'Fly London to Tokyo', 'Depart Heathrow on an evening flight (placeholder 19:00). Sleep on the plane. The night of 21 Oct is spent in the air, not in a hotel.'),
            day(2, '2028-10-22', 'Tokyo', 'travel', 'Tokyo hotel', 'Arrive Tokyo', 'Land late afternoon (placeholder 16:30). Transfer to the hotel near Maihama. Early night.'),
            day(3, '2028-10-23', 'Tokyo', 'park', 'Tokyo hotel', 'Tokyo Disneyland', 'Full day at Tokyo Disneyland. Ideas: Enchanted Tale of Beauty and the Beast, Pooh\u2019s Hunny Hunt, Baymax. Evening parade and fireworks. Paid Premier Access is bought in the app.'),
            day(4, '2028-10-24', 'Tokyo', 'park', 'Tokyo hotel', 'Tokyo DisneySea, day 1', 'Full day at DisneySea. Ideas: Fantasy Springs (Frozen, Rapunzel, Peter Pan), Soarin\u2019, Journey to the Center of the Earth.'),
            day(5, '2028-10-25', 'Tokyo', 'park', 'Tokyo hotel', 'Tokyo DisneySea, day 2', 'Second day at DisneySea (a separate 1-day ticket, already in the plan). Shows, the harbour and the rides missed on day 1.'),
            day(6, '2028-10-26', 'Tokyo', 'city', 'Tokyo hotel', 'Tokyo city day', 'Shibuya, Harajuku, Akihabara, Asakusa (Senso-ji). Last evening in Tokyo. Check out is on the 27th.'),
            day(7, '2028-10-27', 'Tokyo to Shanghai', 'travel', 'Shanghai hotel', 'Fly Tokyo to Shanghai', 'Morning flight (placeholder 10:00), about 3 to 4 hours. Check in at the hotel. Evening walk on the Bund. China visa-free entry (30 days) is published to 31 Dec 2028.'),
            day(8, '2028-10-28', 'Shanghai', 'city', 'Shanghai hotel', 'Shanghai city day', 'Yu Garden, French Concession, Nanjing Road, Shanghai Tower observation deck.'),
            day(9, '2028-10-29', 'Shanghai', 'park', 'Shanghai hotel', 'Shanghai Disneyland, day 1 (weekend)', 'Full day at Shanghai Disneyland. Ideas: TRON, Pirates of the Caribbean, Zootopia: Hot Pursuit, Soarin\u2019. Sunday, so expect higher prices and crowds. Bring original passports for the real-name tickets.'),
            day(10, '2028-10-30', 'Shanghai', 'park', 'Shanghai hotel', 'Shanghai Disneyland, day 2', 'Second day of the 2-day ticket. Pack for Hong Kong in the evening.'),
            day(11, '2028-10-31', 'Shanghai to Hong Kong', 'travel', 'Hong Kong hotel', 'Fly Shanghai to Hong Kong', 'Flight (placeholder 11:00), about 2h30. Check in. Evening: Victoria Harbour. It is Halloween.'),
            day(12, '2028-11-01', 'Hong Kong', 'park', 'Hong Kong hotel', 'Hong Kong Disneyland, day 1', 'Full day. Ideas: World of Frozen, Mystic Manor, Big Grizzly Mountain. Wednesday, a weekday.'),
            day(13, '2028-11-02', 'Hong Kong', 'park', 'Hong Kong hotel', 'Hong Kong Disneyland, day 2', 'Second day of the 2-day ticket. Thursday, a weekday.'),
            day(14, '2028-11-03', 'Hong Kong', 'city', 'Hong Kong hotel', 'Hong Kong city day', 'Victoria Peak, Star Ferry, Temple Street Night Market, dim sum lunch. Or Big Buddha and Ngong Ping 360. Pack for Singapore.'),
            day(15, '2028-11-04', 'Hong Kong to Singapore', 'travel', 'Singapore hotel', 'Fly Hong Kong to Singapore', 'Flight (placeholder 10:00), about 4 hours. Complete the SG Arrival Card online within 3 days before arrival. Check in at the Singapore hotel.'),
            day(16, '2028-11-05', 'Singapore', 'city', 'Singapore hotel', 'Singapore city day', 'Marina Bay, Gardens by the Bay, Chinatown, hawker food. Stay close to Marina Bay so the cruise terminal is near. The evening before boarding.'),
            day(17, '2028-11-06', 'Singapore', 'cruise', 'On the ship', 'Board the Disney Adventure (reference date)', 'Embark at Marina Bay Cruise Centre. Boarding from about 4:00 PM on the 2027 pattern; pick a Port Arrival Time about 30 days before and check in online. REFERENCE: the 2028 sailing is not on sale. Mon 6 Nov follows the 2027 pattern of 3-night sailings on Mondays. Update the date on the Disney cruise tab when Disney publishes 2028 sailings.'),
            day(18, '2028-11-07', 'At sea', 'cruise', 'On the ship', 'At sea', 'A full day on board. The 3-night sailings are sea-only (no port of call).'),
            day(19, '2028-11-08', 'At sea', 'cruise', 'On the ship', 'At sea', 'A second full day on board. Pack tonight; luggage goes out the night before.'),
            day(20, '2028-11-09', 'Singapore', 'cruise', 'Singapore hotel', 'Disembark in Singapore', 'Disembark 7 to 10 am. Check in at the Singapore hotel (third hotel night). Rest or a last look around the city.'),
            day(21, '2028-11-10', 'Singapore to London', 'travel', 'Home', 'Fly Singapore to London', 'Fly home on a daytime flight (placeholder 10:30) landing in London that afternoon. Zero spare days: use a flexible fare. A departure after about 18:00 Singapore time lands on 11 Nov.')
        ],
        checklistGroups: ['6 months before', '3 months before', '1 month before', '1 week before'],
        checklist: [
            ck('ck-flights', '6 months before', 'Choose cabin and book flights (London to Tokyo, Tokyo to Shanghai, Shanghai to Hong Kong, Hong Kong to Singapore, Singapore to London on a daytime flight)'),
            ck('ck-tokyo-hotel', '6 months before', 'Choose and book the Tokyo hotel (on-site or off-site)'),
            ck('ck-insurance', '6 months before', 'Get travel insurance covering Japan, China and Hong Kong'),
            ck('ck-passport', '6 months before', 'Check both passports: valid until at least 4 May 2029 (Singapore needs 6 months after arrival on 4 Nov 2028; China 28 Apr 2029, with 2 blank pages)'),
            ck('ck-nicola-passport', '6 months before', 'Confirm Nicola Ross\u2019s passport nationality and re-check entry rules for it'),
            ck('ck-cruise-watch', '6 months before', 'Check the Disney Cruise Line site for Disney Adventure 2028 sailings (none on sale yet), then update the sailing date and fares on the Disney cruise tab'),
            ck('ck-sh-hotel', '3 months before', 'Book the Shanghai hotel'),
            ck('ck-sg-hotel', '3 months before', 'Book the Singapore hotel for 4, 5 and 9 Nov (near Marina Bay)'),
            ck('ck-hk-hotel', '3 months before', 'Book the Hong Kong hotel (check whether the Hong Kong Disneyland Hotel has reopened)'),
            ck('ck-tokyo-tickets', '3 months before', 'Buy Tokyo Disney tickets (on sale 2 months ahead, 14:00 Japan time)'),
            ck('ck-vpn', '3 months before', 'Download a VPN before entering China'),
            ck('ck-alipay', '3 months before', 'Set up Alipay or WeChat Pay for China'),
            ck('ck-esim', '3 months before', 'Order eSIMs'),
            ck('ck-sh-tickets', '1 month before', 'Buy Shanghai Disneyland tickets in both names (real-name tickets)'),
            ck('ck-hk-tickets', '1 month before', 'Buy Hong Kong Disneyland tickets (check whether a park reservation is needed)'),
            ck('ck-apps', '1 month before', 'Download apps (Tokyo Disney Resort app, Shanghai Disney Resort, Hong Kong Disneyland, WeChat)'),
            ck('ck-visa', '1 month before', 'Re-check China visa-free status, whether JESTA is required for Japan, the China arrival card and the Singapore entry rules'),
            ck('ck-cruise-checkin', '1 month before', 'Cruise: pick a Port Arrival Time (about 30 days before sailing) and check in online'),
            ck('ck-packing-list', '1 month before', 'Start the packing list'),
            ck('ck-sg-card', '1 week before', 'Submit the SG Arrival Card online (within 3 days before arriving in Singapore on 4 Nov)'),
            ck('ck-esim-on', '1 week before', 'Activate eSIMs'),
            ck('ck-maps', '1 week before', 'Download offline maps'),
            ck('ck-cash', '1 week before', 'Get some yen cash'),
            ck('ck-docs', '1 week before', 'Print or save offline copies of bookings and insurance'),
            ck('ck-charge', '1 week before', 'Charge all devices and pack adapters (UK to Japan and China)'),
            ck('ck-pack', '1 week before', 'Pack')
        ],
        openQuestions: [
            { id: 'q-passport', text: 'Nicola Ross\u2019s passport nationality. All entry rules in the Facts tab assume full British citizen passports for both travellers. Visa rules for China, Japan and Hong Kong depend on it.', answer: '', resolved: false },
            { id: 'q-dates', text: 'Confirm or change the dates and route. The agreed plan is 21 Oct to 10 Nov 2028 with Tokyo 5, Shanghai 4, Hong Kong 4 and Singapore 3 hotel nights plus the 3-night cruise (Option B3).', answer: '', resolved: false },
            { id: 'q-tier', text: 'Which tier (Budget, Mid or Premium), which flight cabin, hotel level and stateroom (Oceanview or Verandah)? Mixed choices are possible. Nothing is decided and nothing is booked.', answer: '', resolved: false },
            { id: 'q-cruise', text: 'Has Disney published Disney Adventure sailings for Oct to Nov 2028? Until then the sailing date (Mon 6 Nov 2028) and both fares on the Disney cruise tab are reference figures from the 2027 pattern and 2026/27 fares. Enter the real date and fare when they are known.', answer: '', resolved: false },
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
    gap2028: 'No 2028 ticket prices, fares, hotel rates, cruise sailings or fares, park hours, closure days, event dates or exchange rates exist yet. Where a row uses 2026/27 figures, the status is at most indicative.',
    cruiseNotice: 'The cruise sailing date, both fares and every 2028 cruise fact are reference figures. They follow the 2027 pattern (3-night sailings on Mondays) and 2026/27 fares. 2028 sailings are not on sale: Disney has not put any 2028 Disney Adventure sailing on sale (the latest on sale is Thu 30 Dec 2027). Enter the real sailing date and fare on the Disney cruise tab once they are published.',
    recommendation: {
        verdict: 'Agreed plan: Option B3, cruise last. 21 days, Sat 21 Oct to Fri 10 Nov 2028, London to Tokyo, Shanghai, Hong Kong, Singapore (a 3-night Disney Adventure sailing Mon 6 to Thu 9 Nov), Singapore to London. Hotel nights: Tokyo 5, Shanghai 4, Hong Kong 4, Singapore 3 (4, 5 and 9 Nov).',
        reasons: [
            'Shanghai is 27 to 31 Oct, before the China International Import Expo (5 to 10 Nov in 2026; 2028 dates unpublished). Cruise-first would put Shanghai on 2 to 6 Nov (indicative).',
            'All three Tokyo park days (Mon 23 to Wed 25 Oct) sit inside Tokyo Disney Halloween with adult costumes allowed, on the 2026 pattern of 16 to 31 Oct (indicative; 2028 unverified).',
            'Both Hong Kong park days (Wed 1 and Thu 2 Nov) are weekdays, and no park day is on a public holiday (indicative).',
            'The extra flight is cheaper than the alternative: Hong Kong to Singapore about \u00a382 to \u00a3110 per person against Singapore to Tokyo about \u00a3125 to \u00a3175 (cheapest economy fares seen, indicative).',
            'The cruise ends the trip after 7 park days, with a direct Singapore to London flight home.',
            '21 Oct 2028 is a Saturday and 10 Nov a Friday (verified by calendar). China visa-free entry for UK passports is published to 31 Dec 2028 and covers 27 to 31 Oct (verified).'
        ],
        watch: [
            'Shanghai park day 1 (Sun 29 Oct) is a weekend, which carries higher tickets.',
            'JESTA may be required by Oct 2028.',
            'Hong Kong Disneyland Hotel may still be closed.',
            'Half-term may raise the 21 Oct fare.',
            'The planner keeps 5/4/4 city nights (the old plan had 6/6/7) to fit the cruise inside 21 days.'
        ]
    },
    // Main risks of Option B3, ranked (cruise report section 6). Shown in the Overview and Cruise tabs.
    risks: [
        { id: 'rk-2028', title: 'No 2028 sailings on sale', text: 'Disney has not put any 2028 Disney Adventure sailing on sale (latest on sale Thu 30 Dec 2027). Mon 6 Nov 2028 is a reference date from the 2027 Monday pattern. If Disney does not sail that day the plan shifts or fails. Check the Disney Cruise Line site when 2028 opens. When it will open is unpublished (the 2027 sailings were announced about 13 months ahead; that is a pattern, not a promise).', source: 'https://www.mousesavers.com/disney-cruise-tips/2028-disney-cruise-schedule-sail-dates-ports-more/ ; https://www.singaporedisneycruise.com/', status: 'indicative' },
        { id: 'rk-spare', title: 'Zero spare days', text: 'The plan uses all 21 days. A cancelled sailing (precedent: one sailing in May 2026 was cancelled after boarding), a missed flight or a typhoon delay leaves no slack. Use flexible fares, and fly to Singapore the day before sailing as planned.', source: 'https://www.singaporedisneycruise.com/ ; https://insidethemagic.net/2026/05/disney-kicked-families-off-its-newest-cruise-ship-and-left-them-stranded-in-singapore-el1/', status: 'indicative' },
        { id: 'rk-late', title: 'Late flight home lands on 11 Nov', text: 'Singapore to London departures run from 01:05 to 23:45 depending on the schedule period. A 23:45 departure on Fri 10 Nov lands on Sat 11 Nov, past the 21 days counted by arrival date. A daytime flight is advised (leave before about 18:00 Singapore time to land on 10 Nov).', source: 'https://www.directflights.com/SIN-LHR', status: 'indicative' },
        { id: 'rk-ccy', title: 'Currency', text: 'The cruise and the Singapore hotel prices are in US dollars. The GBP to USD rate in 2028 is unknown.', source: 'https://open.er-api.com/v6/latest/GBP', status: 'verified' }
    ],
    facts: [
        F('en-cn-visa', 'Entry requirements', 'China visa-free, UK passport', '30 days for tourism, business, family visits and transit, ordinary passport. First granted 17 Feb 2026 to 31 Dec 2026. An extension notice dated 2 Dec 2026 runs to 24:00 Beijing time on 31 Dec 2028. The Shanghai stay (27 to 31 Oct 2028) falls inside it, about two months before expiry. The policy is time-limited and was extended in steps, so it may change again.', 'https://www.gov.uk/foreign-travel-advice/china/entry-requirements ; https://manchester.china-consulate.gov.cn/eng/tzgg/202612/t20261202_12071290.htm', 'verified', 'Verified to 31 Dec 2028. Re-check before booking.'),
        F('en-cn-passport', 'Entry requirements', 'China passport rule', 'Valid at least 6 months after arrival, with 2 blank pages (about 27 Apr 2029 or later).', 'https://www.gov.uk/foreign-travel-advice/china/entry-requirements', 'verified'),
        F('en-cn-card', 'Entry requirements', 'China arrival card', 'Online card available since 20 Nov 2025, or completed on arrival. Whether it applies in Oct 2028 is not published.', 'https://us.china-embassy.gov.cn/eng/lsfw/zj/qz2021/202512/t20251203_11765346.htm', 'indicative', 'Verified for 2026; 2028 unverified.'),
        F('en-cn-reg', 'Entry requirements', 'China hotel registration', 'Police registration within 24 hours. Hotels do it at check-in.', 'https://www.gov.uk/foreign-travel-advice/china/entry-requirements', 'verified'),
        F('en-jp', 'Entry requirements', 'Japan entry', 'Passport valid for the stay, one blank page. Visa for up to 90 days (tourism) granted on arrival.', 'https://www.gov.uk/foreign-travel-advice/japan/entry-requirements', 'verified'),
        F('en-vjw', 'Entry requirements', 'Visit Japan Web', 'Free, optional pre-registration. One QR code per person.', 'https://services.digital.go.jp/en/visit-japan-web/guide', 'verified', 'Optional status comes from secondary guides.'),
        F('en-jesta', 'Entry requirements', 'Japan JESTA e-authorisation', 'Law passed 29 May 2026 for visa-exempt visitors. Start date set by government order, no later than 31 Mar 2029, targeted for fiscal 2028. It may apply to an Oct 2028 trip. Start date not published.', 'https://www.ivisa.com/news/2026-05-29-jp-japan-passes-law-jesta-electronic-travel-authorization', 'indicative', 'Start date unverified.'),
        F('en-hk', 'Entry requirements', 'Hong Kong entry', 'Passport valid at least 1 month after departure. Up to 6 months visa-free for UK citizens. BN(O) passports not accepted.', 'https://www.gov.uk/foreign-travel-advice/hong-kong/entry-requirements', 'verified'),
        F('en-hk-card', 'Entry requirements', 'Hong Kong arrival card', 'Not mentioned by the FCDO. The Immigration Department was not checked.', 'https://www.gov.uk/foreign-travel-advice/hong-kong/entry-requirements', 'unverified'),
        F('en-hk-ecig', 'Entry requirements', 'Hong Kong e-cigarettes', 'Banned to bring in. Public possession illegal from 30 Apr 2026.', 'https://www.gov.uk/foreign-travel-advice/hong-kong/entry-requirements', 'verified'),
        F('en-sg-visa', 'Entry requirements', 'Singapore visa, UK passport', 'No visa for tourism. Stay at the immigration officer\u2019s discretion, normally 30 to 90 days. The trip is in Singapore 4 to 10 Nov 2028 (including the cruise).', 'https://www.gov.uk/foreign-travel-advice/singapore/entry-requirements', 'verified'),
        F('en-sg-passport', 'Entry requirements', 'Singapore passport rule', 'Passport valid at least 6 months after arrival. Arrival is 4 Nov 2028, so the passport must be valid to at least 4 May 2029. That is the binding passport date for the whole trip (China needs about 27 Apr 2029).', 'https://www.gov.uk/foreign-travel-advice/singapore/entry-requirements', 'verified', 'The date is arithmetic from the rule.'),
        F('en-sg-card', 'Entry requirements', 'SG Arrival Card', 'Mandatory, free, online. Submit within 3 days before arrival, including the day of arrival; biometrics are recorded.', 'https://www.ica.gov.sg/information-and-e-services/entry-and-departure/entering-singapore/sg-arrival-card-with-electronic-health-declaration ; https://www.gov.uk/foreign-travel-advice/singapore/entry-requirements', 'verified', 'Verified for 2026; 2028 unverified.'),
        F('en-sg-yf', 'Entry requirements', 'Singapore yellow fever rule', 'A certificate is needed only for arrivals who have been in a listed country in the previous 6 days. The Japan, China, Hong Kong and UK route is not affected as listed on the gov.uk page.', 'https://www.gov.uk/foreign-travel-advice/singapore/entry-requirements', 'verified'),
        F('en-cruise-docs', 'Entry requirements', 'Cruise documents', 'Disney requires all documents to be valid for the entire voyage. Pick a Port Arrival Time about 30 days before sailing and check in online before it. Debarkation is 7 to 10 am.', 'https://disneycruise.disney.go.com/guest-services/passport-travel-documentation/ ; https://disneycruise.disney.go.com/en-gb/ships/adventure/disney-adventure-pre-arrival/get-ready-for-debarkation/', 'verified', 'Official page snippets; the pages could not be fully fetched.'),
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
        F('ev-tokyo-hw', 'Events, holidays and weather', 'Tokyo Disney Halloween', '2026: 16 Sep to 31 Oct (adult costumes allowed 16 to 31 Oct only). 2027: 2 Sep to 31 Oct. If 2028 follows, the Tokyo days (22 to 27 Oct) fall inside the event.', 'https://www.olc.co.jp/en/news/news_tdr/20260713_01e/main/0/link/20260713_01e.pdf', 'indicative', '2026 verified; 2027 indicative; 2028 unverified.'),
        F('ev-tokyo-xmas', 'Events, holidays and weather', 'Tokyo Disney Christmas', '2026: 11 Nov to 25 Dec, starting the day after the Singapore to London flight.', 'https://www.olc.co.jp/en/news/news_tdr/20260909_01e/main/0/link/20260909_01e.pdf', 'indicative', '2026 pattern.'),
        F('ev-sh-hw', 'Events, holidays and weather', 'Shanghai Disney Halloween', '2026: 4 Oct to 1 Nov, with Spook-tacular Days 16 to 18, 23 to 25 and 29 Oct to 1 Nov.', 'https://hauntedattractionnetwork.com/shanghai-disneyland-halloween/', 'indicative', '2026 pattern.'),
        F('ev-hk-hw', 'Events, holidays and weather', 'Hong Kong Disney Halloween Time', '2026: 18 Sep to 1 Nov. Christmas from 17 Nov 2026 (official press room); another site says 20 Nov, so that date conflicts. The Hong Kong stay (31 Oct to 4 Nov) is mostly after Halloween Time; Wed 1 Nov is the last day of Halloween Time in the 2026 pattern, and Christmas starts after the stay.', 'https://news.hongkongdisneyland.com/en/gather-the-wickedest-fun-squad-as-disney-halloween-time-takes-over-hong-kong-disneyland-resort/', 'indicative', 'Halloween dates verified (2026); Christmas start unverified (conflict).'),
        F('ev-golden', 'Events, holidays and weather', 'China Golden Week 2028', '1 to 8 Oct 2028, ending 13 days before departure. No China holiday found 28 Oct to 3 Nov.', 'https://www.travelchinaguide.com/intro/festival/national.htm ; https://www.timeanddate.com/holidays/china/2028', 'indicative', 'The State Council usually confirms late in the preceding year.'),
        F('ev-hols', 'Events, holidays and weather', 'Hong Kong and Japan holidays', 'Chung Yeung Thu on 26 Oct 2028 in Hong Kong (the trip is in Tokyo). Culture Day in Japan on Fri 3 Nov 2028 (the trip is in Hong Kong). No park day falls on a public holiday. Singapore Deepavali is Tue 17 Oct 2028, before the trip.', 'https://www.timeanddate.com/holidays/hong-kong/2028 ; https://www.timeanddate.com/holidays/japan/2028', 'indicative'),
        F('ev-halfterm', 'Events, holidays and weather', 'UK autumn half-term 2028', 'Not published. One draft council calendar ends term on 20 Oct 2028, putting half-term from Mon 23 Oct. Outbound Saturday 21 Oct may carry higher fares.', 'https://www.nottinghamshire.gov.uk/care/adult-social-care/education/school-holidays-and-closures/consultation-on-school-term-time-dates', 'unverified'),
        F('ev-weather', 'Events, holidays and weather', 'Weather, late Oct to early Nov', 'Tokyo Oct normal 22.0/14.8 C, rain 234.8 mm (wettest month); Nov 16.7/8.8 C, 96.3 mm; 3.3 typhoon approaches a year, October 0.7. Shanghai about 15 to 20 C, typhoons mainly July to September. Hong Kong Oct rain normal 120.3 mm, Nov 39.3 mm; Nov 2024 had three cyclone episodes and 5x normal rain.', 'https://japanactivity.com/tokyo-weather-by-month ; https://www.travelchinaguide.com/cityguides/shanghai/autumn.htm ; https://www.hko.gov.hk/en/wxinfo/pastwx/mws2024/mws202411.htm', 'indicative', 'Hong Kong rainfall verified (HKO); Tokyo and Shanghai indicative.'),
        F('ev-crowd', 'Events, holidays and weather', '2028 crowd levels', 'No crowd calendar exists.', 'n/a', 'unverified'),
        F('fl-direct', 'Flights', 'Non-stop service', 'London to Tokyo Haneda: BA, JAL, ANA; about 35 weekly; 13h25 to 14h15. Hong Kong to London: Cathay and BA; 42 weekly; 13h55 to 14h50. Singapore to London Heathrow non-stop: departures 01:05 to 23:45 by schedule period, 13h30 to 15h15. Hong Kong to Singapore non-stop 3h45 to 4h15. Tokyo to Shanghai (about 3h05 to 4h00) and Shanghai to Hong Kong (about 2h10 to 2h35) both exist.', 'https://www.directflights.com/LHR-HND ; https://www.directflights.com/HKG-LHR ; https://www.directflights.com/SIN-LHR ; https://www.directflights.com/HKG-SIN ; https://www.directflights.com/NRT-PVG ; https://www.directflights.com/HKG-SHA', 'indicative', 'Current schedule; airline list for the short legs unverified.'),
        F('fl-cabins', 'Flights', 'Cabin fares by leg', 'Fares are 2026/27 "from" prices seen on 2026-12-08. No Oct/Nov 2028 fare is on sale. No fares by cabin were found for London to Tokyo, Tokyo to Shanghai or Shanghai to Hong Kong premium cabins. The original page\u2019s figures (GBP 500 to 700 economy, 1,100 to 1,600 premium economy, 3,200 to 5,200 business) are unsourced.', 'n/a', 'unverified'),
        F('fl-openjaw', 'Flights', 'Open-jaw quote', 'No multi-city quote (London to Tokyo out, Singapore to London home) was found. The planner keeps its existing return fares as a stand-in (stand-in return fare, not a quote). The premium economy and business samples are Hong Kong to London return fares; Kayak\u2019s London to Singapore economy return of about \u00a3593 to \u00a3843 sits inside the existing economy range.', 'n/a', 'unverified'),
        F('fl-times', 'Flights', 'Airline times on the original page', 'Examples such as BA 09:30 could not be confirmed and clashed with the itinerary. They are removed. Times in the planner are placeholders.', 'n/a', 'unverified'),
        F('b-assume', 'Budget assumptions', 'How the package totals are built', 'Every price is a 2026/27 figure seen on 2026-12-08, converted at the rates in the Budget tab, so all totals are indicative and none is a 2028 price. One room for two, Tokyo 5, Shanghai 4, Hong Kong 4 and Singapore 3 hotel nights plus a 3-night cruise. Seven park days: three 1-day Tokyo tickets, a 2-day Shanghai ticket and a 2-day Hong Kong ticket per person. The cruise is two adults sharing a stateroom with gratuities; its high case is 1.5 times the fare plus gratuities, an illustrative planning allowance and not a price. Premier Access, airport transfers, rail passes and in-park meals are not included. Local transport and food use traveller-reported daily averages per person. Contingency is a planning assumption of 10%, not a sourced figure.', 'https://www.budgetyourtrip.com/japan ; https://www.budgetyourtrip.com/china ; https://www.budgetyourtrip.com/hong-kong ; https://www.budgetyourtrip.com/singapore', 'indicative', 'Daily averages come from small traveller samples; China is a national figure, not Shanghai.'),
        F('c-status', 'Disney cruise (reference only)', 'Sailings for Oct to Nov 2028', 'Not on sale. The latest sailing on sale is Thu 30 Dec 2027. MouseSavers\u2019 2028 page (updated 19 Oct 2026) says no 2028 Disney Adventure cruises are announced. When Disney will open 2028 is not published; the Oct to Dec 2027 sailings were announced 25 Aug 2026 and on sale 8 Sep 2026, about 13 months ahead. That is an observed pattern, not a promise.', 'https://www.mousesavers.com/disney-cruise-tips/2028-disney-cruise-schedule-sail-dates-ports-more/ ; https://www.singaporedisneycruise.com/', 'indicative', 'Aggregator lists; the official pages sit behind a booking queue and could not be read.'),
        F('c-pattern', 'Disney cruise (reference only)', 'Sailing pattern used for the date', 'Round trips from Marina Bay Cruise Centre, Singapore. 3-night sailings every Monday and 4-night every Thursday in the 2027 list. The planner uses 3-night only. Mon 6 Nov 2028 follows the 2027 Monday pattern. It is a reference date, not a booking fact. 3-night sailings have no port of call. Boarding from 4:00 PM, disembark 7 to 10 am.', 'https://www.mousesavers.com/disney-cruise-tips/2027-disney-cruise-schedule-sail-dates-ports-more/ ; https://www.singaporedisneycruise.com/', 'indicative', '2028 unverified.'),
        F('c-fare', 'Disney cruise (reference only)', 'Fares used (two adults sharing, 3 nights)', 'Lowest published fares, 2026/27 (not date-specific, not 2028): oceanview US$1,318 and verandah US$1,438 for two, including taxes, port fees and government charges, before gratuities. At 1 GBP = 1.2994 USD: about \u00a31,014 and \u00a31,107. The inside cabin is not offered. The site says the cheapest weeks have been October and November outside Deepavali.', 'https://www.singaporedisneycruise.com/', 'indicative', 'Independent guide converted at mid-market; official fare pages could not be read. 2028 unverified.'),
        F('c-grat', 'Disney cruise (reference only)', 'Gratuities', 'US$16 per guest per night, so US$96 for two adults for 3 nights (about \u00a374). Added to the fare in every cruise total. The 2028 level is unverified.', 'https://disneycruise.disney.go.com/faq/onboard-services/gratuities/', 'verified', 'Verified for the amount from a search snippet; 2028 level unverified.'),
        F('c-high', 'Disney cruise (reference only)', 'High case', 'High case = 1.5 times the fare plus gratuities. The 1.5 is an illustrative planning allowance, not a published price. The same site says the same cabin can cost 30 to 50% more in peak weeks, and one 2027 datapoint suggests more spread. Expect Oct and Nov dates to be nearer the low case if the seasonality statement holds.', 'https://www.singaporedisneycruise.com/ ; https://www.straitstimes.com/life/travel/disney-adventure-launches-four-night-sailings-with-stop-in-langkawi-from-dec-31', 'unverified', 'Planning allowance for 2028; not a price.'),
        F('c-incl', 'Disney cruise (reference only)', 'What the fare includes and what is extra', 'Included: meals in the rotational restaurants and counters, Broadway-style shows, fireworks at sea, the ship\u2019s rides, pools and slides, soft drinks, tea and coffee at stations, taxes, port fees and government charges. Extra: gratuities (added in the planner), alcohol, Palo Trattoria and Mike and Sulley\u2019s, bubble tea and cafes, Wi-Fi, spa, most room service, and any card fee (banks usually add 1 to 3.5% on a USD payment). Disney charges in USD.', 'https://www.singaporedisneycruise.com/', 'indicative'),
        F('c-sgh', 'Disney cruise (reference only)', 'Singapore hotel prices', 'Mid level about \u00a3155 a night (US$201). Upper level about \u00a3276 to \u00a3331 a night (US$359 before about 19% service charge and GST, up to about US$430 with them). There is no budget Singapore hotel option, so the Budget preset uses the Mid hotel. Averages from traveller samples, not rates for 4, 5 and 9 Nov 2028 or for a cruise-terminal location.', 'https://www.budgetyourtrip.com/singapore', 'indicative'),
        F('c-flights', 'Disney cruise (reference only)', 'Hong Kong to Singapore flight', 'Non-stop 3h45 to 4h15. One way from US$107 (Omio, Cathay), Scoot from US$109, Kayak from US$143, about \u00a382 to \u00a3110 per person. Economy only: no premium economy or business fare found. The same-day average (US$497) is not used.', 'https://www.directflights.com/HKG-SIN ; https://www.omio.com/flights/hong-kong/singapore-urv4j ; https://www.kayak.com/flight-routes/Hong-Kong-Intl-HKG/Singapore-Changi-SIN', 'indicative', '2026/27 fares; no 2028 fare exists.'),
        F('c-service', 'Disney cruise (reference only)', 'Service record', 'The ship entered service from Singapore on 10 Mar 2026. One 7 to 11 May 2026 sailing was cancelled after guests boarded (mechanical issue). A cancelled or changed sailing would leave the Singapore block empty.', 'https://www.singaporedisneycruise.com/ ; https://insidethemagic.net/2026/05/disney-kicked-families-off-its-newest-cruise-ship-and-left-them-stranded-in-singapore-el1/', 'indicative')
    ],
    unverified: [
        'Any Disney Adventure sailing date, length, price or on-sale date for 2028; whether Disney sails on Mon 6 Nov 2028. The cruise high case is a planning allowance, not a price.',
        'Singapore hotel prices for 4, 5 and 9 Nov 2028; Singapore to London departure times on Fri 10 Nov 2028; premium economy or business fares for Hong Kong to Singapore.',
        'All 2028 fares, flight timetables and seat availability; cabin-level fares for London to Tokyo, Tokyo to Shanghai and Shanghai to Hong Kong; any multi-city quote (London to Tokyo out, Singapore to London home).',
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
