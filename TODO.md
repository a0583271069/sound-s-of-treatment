# TODO / lista - innen folytatjuk (frissitve: 2026-12-07)

Avraham ekezet nelkul ir, ezert itt is. Mindenhol ferfi megszolitas.
[KERDES] = Avrahamnak kell valaszolnia. A tesztek kulon vannak a vegen (G).
Kovetkezo megbeszelt lepes: valodi telefon teszt (G).

## A. Fontos, hamar
1. GEMINI SZAMLAZAS - elobb, mint az elso igazi paciens felvetele vagy fotoja.
   - Az INGYENES (unpaid) Gemini API-ban a Google a bekuldott tartalmat termekfejlesztesre hasznalja, emberi ellenorok olvashatjak, es a feltetelek szerint nem szabad benne erzekeny/szemelyes adatot kuldeni.
   - "Paid" csak akkor, ha a kulcs Cloud projektjehez aktiv szamlazasi fiok tartozik.
   - Teendo: console.cloud.google.com -> Billing: a Gemini kulcs projektjen legyen szamlazas. [KERDES: be van kapcsolva?]
   - A feltetelek tiltjak a klinikai gyakorlatban / orvosi tanacsadasban valo hasznalatot. Mi csak jegyzetet es osszefoglalot kerunk, diagnozist/kezelesi tanacsot nem - igy is maradjon.
2. KERDOIV VALASZOK az appban. Most az app csak azt latja, kitoltotte-e (HEALTH_FILE), a valaszokat nem mutatja. Az AppSheet "שאלון רפואי" nezete mutatta. Ellenjavallat/gyogyszer/allergia figyelmezteto savkent a kezeles kepernyon is. Ez az AppSheet kikapcsolas feltetele.
3. Jelszo-probalgatas elleni vedelem: N hibas probalkozas utan zarolas (a doPost most korlatlan probalkozast enged). Plusz belepesi naplo.
4. BELEEGYEZO NYILATKOZAT + adatvedelmi szoveg: fenykep, hangfelvetel, AI feldolgozas, megorzes. Alairas az appban, a paciens mappajaba mentve.
   - Izrael: a 13. modositas 2025.08.14 ota hatalyos; az egeszsegi adat kulonlegesen erzekeny kategoria.
   - PPA-bejelentes csak 100 000 foi kulonlegesen erzekeny adat folott kotelezo - nalad ez nem all fenn. A biztonsagi es tajekoztatasi kotelezettsegek attol meg vonatkoznak.
   - Egy ugyved/adatvedelmi szakember nezze at egyszer a nyilatkozatot es a vedelmi lepeseket. Kerdes nekik: kell-e adatvedelmi felelos (DPO) egy egyszemelyes rendelonek.
5. HANGFELVETEL jogi oldala: a beszelgetes RESZTVEVOJE felvehet a masik beleegyezese nelkul (a titkos lehallgatasi torveny a kivulallo lehallgatast bunteti), de vannak kivetelek. Mivel egeszsegi adat, mindig legyen irasos beleegyezes (lasd 4).
6. MEGORZES: a gyogyito koteles megorizni a paciens iratat, az idotartam irattipusonkent valtozik (Public Health (Records Retention) rendelet melleklete). A "metapel" fogalma a betegjogi torvenyben konkret szakmakat sorol fel - [KERDES a szakmai egyesuletnek/ugyvednek]: Avraham szakmaja ide tartozik-e. Addig: SEMMIT nem torlunk; archivalas legyen, ne torles.

## B. Szamlazas
- Izrael: foglalasi szam (allocation number) csak olyan szamlara kell, amit mas "osek murshe" cegnek allitasz ki (B2B) es 5 000 NIS (afa nelkul) folott - 2026.06.01 ota. Maganszemelyes pacienseknel nem kell. (korabbi kutatas, ujra ellenorizni)
- Osek patur eves forgalmi plafon 2026-ban: 122 833 NIS (korabbi kutatas, ujra ellenorizni).
- Morning (Green Invoice) API: JWT token; egy harmadik fel leirasa szerint (2026 majus) API-hoz "Best" csomag vagy magasabb kell - a hivatalos arlistan ellenorizni. A Morning tud foglalasi szamot automatikusan kerni az adohivataltol.
- Terv: "szamla/nyugta" gomb a kezeles utan (osszeg, fizetesi mod), a szamla PDF a paciens adatlapjan es WhatsApp/email kuldes.
- [KERDES] osek patur vagy murshe? Van mar szamlazo programja (Morning, ...)? 

## C. Hatralevo teendok a regi listabol
- Szovegek atnezese (kovetes uzenet, kerdoiv uzenet, emlekezteto, gombok) - mind ferfi nemben.
- Nyomtatas/uzlet: nevjegy, polo, logo, QR, Google cegprofil.
- Ketlepcsos belepes a Google fiokra. Az appba PIN nem kell (dontes).
- Szines parbeszed: a talalatok kb. fele szines, mert a felismert idezet nem mindig szo szerinti. Javitas: a Gemini-tol szo szerinti idezetet kerunk minden talalathoz.
- Eredmenyek kepernyo offline betoltese.
- Automata ertesitesek: sikertelen feldolgozas riasztas, kerdoiv emlekezteto.
- Idopontok extrak: Google Naptar szinkron, athelyezes, "nem jelent meg" allapot, idopontbol kezeles inditasa, "mai nap" kepernyo, ismetlodo idopont.
- Regi felvetelek atnevezese az uj nevformara (nem kotelezo).
- Adatexport / torles pacienskerelemre; heti mentes visszaallitasi proba.

## D. AppSheet paritas (mit tud az AppSheet, amit az uj app meg nem)
AppSheet nezetei: Home, Meglevo paciensek, Orvosi kerdoiv, Idopontok (naptar), Felvetelek, "meg nem vizsgalt" (טרם נבדקו), Izmok, Idegek. Egyetlen bot van, az is kikapcsolva - automatizalas nem veszik el.
- HIANYZIK: kerdoiv valaszok megjelenitese (A/2).
- VAN: "meg nem vizsgalt" lista - az eredmeny kepernyon ("לא סומנו N שרירים ו-M עצבים"); idopontok; javitasok (CORRECTIONS); felvetel/szoveg kezelesenkent; izom- es idegtesztek jelolese.
- ELLENORIZNI: izom/ideg katalogus nezet (kereses, leiras) - kulon referencia-lista az appban nincs.
- KICSI: osszes felvetel egy kereshetoen listaban.
- Kikapcsolasi feltetel: A/2 kesz + valodi telefon teszt sikeres + 1-2 het parhuzamos hasznalat. Az AppSheet addig fut. [KERDES: mikor mondja Avraham, hogy mehet?]

## E. Uj otletek (kutatas alapjan)
Emlekeztetok / ertesitesek:
- Mivel majdnem minden paciensnek van telefonja, az automata email ritkan hasznalhato; az app listaja (WhatsApp VAGY email) mukodik, de nem automata.
- WhatsApp Business API (automata): Meta 2025.07.01 ota kikuldott uzenetenkent szamol; Izraelben utility sablon 0.0053 USD, marketing 0.0353 USD (2026.10.01-i arlista). Ehhez jon a szolgaltato (BSP) dija, uzleti szam, sablon-jovahagyas, paciens beleegyezes. 100 emlekezteto/honap Meta-dija kb. 2 NIS.
- SMS API (izraeli gateway): arat kerni.
- Push ertesites a sajat telefonra: iPhone-on iOS 16.4+ es a kezdokepernyore telepitett app kell.
- Google Naptar idopont-foglalo oldal (paciens maga foglal): ellenorizni a reszleteket.
- Apps Script email kvota: 100 cimzett/nap (gmail.com), 1500 (Workspace).
- Az emlekezteto bizonyitottan csokkenti a meg nem jelenest (kb. egyharmaddal a metaanalizisek szerint).
Klinikai:
- Fejlodes grafikon paciensenkent (fajdalom, "nem mukodik" izmok/idegek szama kezelesrol kezelesre).
- Test-terkep (elol/hatul), szinezve az eredmennyel.
- Elozo kezeles gyors nezete a kezeles elejen: mi volt rossz, mit javitottunk, mit teszteljunk ujra.
- Ujratesztelesi lista: ami legutobb "nem mukodott".
- Paciens osszefoglalo / hazi feladat (jovahagyas utan WhatsApp vagy PDF).
- Merok: fajdalom 0-10, funkcionalis cel (pl. PSFS).
AI:
- Felismert talalatok jovahagyasa/javitasa egy kattintassal, bizonytalansag jelzese, beszelo-jeloles, heber+magyar diktalas.
Uzlet:
- Csomagok (pl. 5 kezeles), ajandekutalvany, fizetes-kovetes, havi bevetel riport + konyvelo CSV, vissza-nem-jott paciensek listaja, Google ertekeles kerese kezeles utan, honnan hallott rolam, varolista, online foglalas.

## F. Anatomy Trains (Thomas Myers) beepitese
Nev: magyar egyseges forditast nem talaltam. Szo szerint "anatomiai vonatok"; a konyv alcime "Myofascial Meridians" = myofascialis meridianok. A vasuti hasonlatot hasznalja: sinek, allomasok. Izraelben a kurzusok hebe rul vannak, de az angol nevet hasznaljak; egy forrasban "רכבות האנטומיה". A nev ®-vel vedett (Anatomy Trains®) - sajat appban nem gond, nyilvanos anyagokban (honlap, nevjegy) "Myers Anatomy Trains alapjan".
Vonalak (Myers 12 meridianja): Superficial Back (SBL), Superficial Front (SFL), Lateral (LL), Spiral (SPL), 4 Arm line (Superficial Front/Deep Front/Superficial Back/Deep Back), Back Functional, Front Functional (+ Ipsilateral Functional), Deep Front (DFL).
Terv:
1. ANATOMY_LINES tabla a Sheetben: line_id, nev_en, nev_he, sorszam (allomas sorrendje), struktura (szoveg), muscle_key (a MUSCLES tabla kulcsa, ha izom; ures, ha nem izom: szalag, fascia, csont), oldal-szabaly (azonos oldal / kereszt-oldal / ketoldali). A Spiral es a Functional vonalak atkeresztezik a testet, ezert az eredmenyeknel (jobb/bal) a kereszt-oldali izmot kell nezni.
2. Elso valtozatot en keszitem altalanos ismeretbol (konyvet/abrat nem masolok), Avraham javitja - o a szakerto.
3. Eredmenyek kepernyo: "vonat nezet" kapcsolo az izomlista mellett: minden vonal egy sor, az allomasok szinezve (zold/piros/lila/szurke), szamlalo "4/9 nem mukodik".
4. Okos tipp: ha egy izom piros, kiemeljuk a vonal tobbi allomasat ("ezt teszteld kovetkezonek").
5. Osszefoglalo + elozmeny: erintett vonalak a kezeles osszefoglalojaban, trend vonalankent a kezelesek kozott.
6. AI: a vonal-terkep belekerul a Gemini kerdesbe, a talalatok vonal-cimket kapnak.
7. Kesobb: test-abra a vonalakkal.
[KERDES] melyik kiadas/forras alapjan dolgozik Avraham; minden vonal kell, vagy eloszor a fo 7-8; heber vonal-nevek.

## G. Tesztek (kulon)
Valodi telefon: mikrofonfelvetel, kamera/foto, ertelmezi-e a Gemini az appbol jovo AAC felvetelt, az uj hangfajl-nev (Nev_Vezeteknev##_tipulN) ellenorzese a Drive-ban, szombati/unnepi nap a kovetes es emlekezteto futasban, emlekezteto email, WhatsApp/email valasztas a listaban.

## H. Forrasok (2026-12-07 kutatas)
- Gemini feltetelek: https://ai.google.dev/terms
- Izrael 13. modositas: https://iapp.org/news/a/israel-marks-a-new-era-in-privacy-law-amendment-13-ushers-in-sweeping-reform , https://www.gov.il/he/service/notice-obligation , https://www.loc.gov/item/global-legal-monitor/2025-11-17/israel-amendment-to-privacy-protection-law-goes-into-effect/
- Megorzes: https://www.kolzchut.org.il/he/שמירת_הרשומה_הרפואית , betegjogi torveny: https://www.btl.gov.il/Laws1/00_0037_000000.pdf
- Hangfelvetel: https://www.kikar.co.il/israel-news/recording-conversations-guide , https://www.gov.il/BlobFolder/dynamiccollectorresultitem/1-19/he/Opinion_119.pdf
- WhatsApp arak: https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing , https://www.useinvent.com/whatsapp-pricing/israel
- Morning API: https://www.greeninvoice.co.il/api-docs/ , https://skillsmp.com/skills/skills-il-accounting-green-invoice-skill-md
- Anatomy Trains: https://watch.anatomytrains.com/anatomy-trains-myofascial-meridians , https://www.anatomytrains.com/?p=205708 , https://shop.elsevier.com/books/anatomy-trains/myers/978-0-443-12710-6
- Korabbi kutatas, forras nincs elmentve (dontes elott ujra ellenorizni): szamla-foglalasi szam kuszob, osek patur plafon, email kvota, iOS push, emlekezteto metaanalizisek.
