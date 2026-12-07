# TODO / lista (2026-12-07) - innen folytatjuk

Magyarul, ekezet nelkul (Avraham igy ir). A tesztelesek kulon vannak a vegen.

## A. Fontos, hamar
1. Gemini adatvedelem: a Gemini kulcs Google Cloud projektjen legyen bekapcsolva a szamlazas (Paid Service). Ingyenes szolgaltatasban emberi ellenorok olvashatjak a bemenetet, es a feltetelek szerint nem kuldhetsz bele szemelyes adatot. A feltetelek tiltjak a klinikai gyakorlatot / orvosi tanacsadast is - nalunk csak jegyzeteles, de tudni kell. Avraham ellenorzi (console.cloud.google.com, Billing).
2. A kitoltott orvosi kerdoiv MEGTEKINTESE az appban (most csak azt latja, hogy kitoltotte-e, a valaszokat nem). Ellenjavallatok, gyogyszerek, allergia.
3. Jelszo-probalgatas ellen vedelem: N hibas probalkozas utan zarolas (a doPost most korlat nelkul hibat ad).
4. Adatvedelmi szoveg + beleegyezo nyilatkozat (fenykep, hangfelvetel, AI feldolgozas), digitalis alairassal. Izrael: 13. modositas 2025.08.14 ota hatalyos, az egeszsegugyi adat kulonlegesen erzekeny; regisztracio/bejelentes csak 100 000 fo folott (nalad nem), de az altalanos kotelezettsegek (biztonsag, tajekoztatas) igen. Ugyvedet/konyvelot megkerdezni.
5. Iratmegorzesi szabaly: az egeszsegugyi rendeletek szerint a rogzitett iratot meg kell orizni, idotartam irattipus szerint (korhazi jarobeteg 7 ev az utolso kezeles utan). Kerdezd meg, rad mi vonatkozik; epitsunk archivalast/torlest.

## B. Szamlazas
- Izrael: foglalasi szam (allocation number) 5 000 NIS (afa nelkul) folott, 2026.06.01 ota, csak olyan szamlara, amit mas "osek murshe"-nek allitasz ki (B2B). Maganszemelyes pacienseknel nem kell.
- osek patur 2026-os plafon: 122 833 NIS eves forgalom.
- Morning (Green Invoice) API: JWT, harmadik fel szerint a "Best" csomag kell. Terv: "szamla/nyugta" gomb a kezeles utan.
- KERDES Avrahamnak: osek patur vagy murshe? van mar szamlazo programja?

## C. Hatralevo teendok a regi listabol (tesztelesen kivul)
- Szovegek atnezese (kovetes uzenet, kerdoiv uzenet, gombok, emlekezteto) - mind ferfi nemben.
- Nyomtatas/uzlet: nevjegy, polo, logo, QR, Google cegprofil.
- AppSheet leallitasa: lasd D. fejezet (paritas-lista). Addig fut parhuzamosan.
- Ketlepcsos belepes: a Google fiokon (Avraham szerint van); az appba PIN nem kell.
- Szines parbeszed: most a talalatok kb. fele szines, mert a felismert idezet nem mindig egyezik a szoveggel. Javitas: a Gemini promptban kerjuk a pontos, szo szerinti idezetet minden talalathoz.
- Eredmenyek kepernyo offline betoltese.
- Automata ertesitesek: sikertelen feldolgozas riasztas, kerdoiv emlekezteto.
- Idopontok extrak: Google Naptar szinkron, ismetlodo/sorozat, idopontbol kezeles inditasa, "mai nap" kepernyo, athelyezes, nem jelent meg allapot.
- Regi felvetelek atnevezese az uj Nev_Vezeteknev##_tipulN formara (nem kotelezo).

## D. AppSheet paritas (mit tud az AppSheet, amit az uj app meg nem)
AppSheet nezetei: Home, Meglevo paciensek, Orvosi kerdoiv (FORM RESPONSES 1), Idopontok (naptar, APPOINTMENTS tabla - ures/nem hasznalt), Felvetelek (TRANSCRIPTS), "Terem nem neztek meg" (MUSCLES_TO_CHECK), Izmok lista, Idegek lista, after_form, rec_form. Egy kikapcsolt bot van, aktiv automatizalas nincs.
Hianyzik az uj appbol:
- kerdoiv valaszainak megtekintese (lasd A/2)
- "tertek nem neztek meg" lista (a felugro ablak reszben leteszi, de nincs kulon lista)
- izom- es ideg-katalogus (kereshetõ referencia) - ez az Anatomy Trains-hez is kell
- osszes felvetel/szoveg listaja, kereshetoen

## E. Uj otletek
Emlekezteto/ertesites:
- SMS vagy WhatsApp API az automata emlekeztetohoz (a legtobb paciensnek van telefonja, igy az automata email ritkan hasznalhato). Korabbi szamitas: WhatsApp utility kb. $0.0053 + szolgaltato kb. $0.005. SMS nemzetkozi szolgaltatoknal 2025-ben kb. $0.17-0.26 egy uzenet Izraelbe, izraeli gateway-eknel (pl. Inforu) kerdezni kell.
- Push ertesites a sajat telefonra ("3 emlekezteto var"): iPhone-on iOS 16.4+ es a kezdokepernyore telepitett app kell.
- Google Naptar idopont-foglalo oldal: szemelyes fiokkal 1 oldal, korlatlan idopont ingyen; az automata email emlekezteto fizetos.
- Apps Script email kvota: 100 cimzett/nap (gmail.com), 1500 (Workspace).
- Az emlekezteto bizonyitottan csokkenti a meg nem jelenest; az uzenet megfogalmazasa szamit.
Klinikai:
- Fejlodes grafikon pacienstol: fajdalom (PAIN_BEFORE), hany izom/ideg "nem mukodik" kezelesrol kezelesre.
- Test-terkep (elol/hatul abra), szinezve az eredmenyekkel.
- Elozo kezeles gyors nezete a kezeles elejen: mi volt rossz, mit javitottunk, mit kell ujra tesztelni.
- Ujratesztelesi lista: ami a mult alkalommal "nem mukodott".
- Paciens osszefoglalo / hazi feladat (PDF vagy WhatsApp), jovahagyas utan.
- Merohoz: fajdalom 0-10 (NPRS), funkcionalis cel (PSFS).
AI:
- Felismert talalatok jovahagyasa/javitasa kattintassal, bizonytalansag jelzese, osszefoglalo, heber+magyar diktalas, beszelo-jeloles.
Uzlet:
- Csomagok (pl. 5 kezeles), ajandekutalvany, fizetes-kovetes (fizetett/tartozik), havi bevetel riport es konyvelo CSV, vissza-nem-jott paciensek listaja (X hete nem volt), Google ertekeles kerese kezeles utan, honnan hallott rolam, szuletesnap uzenet, varolista, online foglalas.
Biztonsag/megbizhatosag:
- Mentes visszaallitasi proba (heti/napi mentes, doctor, watchdog mar van), naplo ki mit valtoztatott, adatexport/torles pacienskerelemre.

## F. Anatomy Trains (Thomas Myers) beepitese
Nev: magyar egyseges forditast nem talaltam, a szakmaban "Anatomy Trains"; szo szerint "anatomiai vonatok" (alcim: myofascialis meridianok). Heberul egy izraeli kurzus-szorolapon: "רכבות האנטומיה". Izraelben heberul tartanak kurzust.
Vonalak (Myers 12 meridian): Superficial Back Line (SBL), Superficial Front Line (SFL), Lateral Line (LL), Spiral Line (SPL), 4 Arm line (Superficial/Deep Front, Superficial/Deep Back), Back Functional Line, Front Functional Line, Ipsilateral Functional Line, Deep Front Line (DFL).
Vedjegy: "ANATOMY TRAINS" bejegyzett vedjegy. A sajat appban nem gond; nyilvanos anyagokban (honlap, nevjegy) ovatosan ("Myers Anatomy Trains alapjan").
Terv:
1. Uj tabla ANATOMY_LINES (vonal, sorrend, allomas = izom/szerkezet, oldal) es hozzarendeles a mi 55 izmunkhoz (es az ideggyokerekhez, ha kell). Sok allomas nem izom (szalag, fascia, csont) - ezeket "allomasnak" vesszuk fel vagy kihagyjuk.
2. Eredmenyek kepernyo: uj "vonat nezet": minden vonal egy sor, allomasok szinezve (zold/piros/lila/szurke), szamlalo "4/9 nem mukodik".
3. Okos tipp: ha egy izom piros, kiemeljuk a vonal tobbi allomasat ("kovetkezo tesztelendo").
4. "Mit hallott" es kezeles-osszefoglalo: erintett vonalak; kezelesek kozott trend vonalankent.
5. Az AI promptba is bekerulhet (vonal-cimke a talalatokhoz).
6. Kesobb: test-abra a vonalakkal.
KELL Avrahamtol: melyik konyv/abra alapjan (en nem masolhatom a konyvet, a hozzarendelest o ellenorzi), es hogy minden izom kell-e vonalba.

## G. Tesztek (kulon)
Mikrofonfelvetel valodi telefonon, kamera/foto, ertelmezi-e a Gemini az appbol jovo AAC felvetelt, az uj hangfajl-nev (Nev_Vezeteknev##_tipulN) ellenorzese a Drive-ban, szombati/unnepi emlekezteto es kovetes futas, emlekezteto email, WhatsApp/email valasztas a listaban.
