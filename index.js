const mineflayer = require('mineflayer');
const http = require('http');

// 1. Mini-serwer WWW dla Rendera (utrzymuje bota przy życiu)
http.createServer((req, res) => {
  res.write("Bot dziala!");
  res.end();
}).listen(8080);

// 2. Konfiguracja połączenia z serwerem
const bot = mineflayer.createBot({
  host: 'anarchia.gg',
  port: 25565,
  username: 'botstupmarlow',
  version: '1.20.4' // <-- Zmień na dokładną wersję serwera
});

const czekaj = (ms) => new Promise(resolve => setTimeout(resolve, ms));

let etap = 'LOGOWANIE';
let petlaLogowania = null;
let petlaHome = null;
let czyJe = false; // Blokada, żeby bot nie próbował jeść kilka razy naraz

// Lista popularnego jedzenia w Minecraftcie (możesz dopisać inne nazwy po angielsku)
const listaJedzenia = [
  'cooked_beef', 'cooked_porkchop', 'cooked_chicken', 'cooked_mutton',
  'cooked_salmon', 'cooked_cod', 'bread', 'baked_potato', 'apple',
  'golden_apple', 'enchanted_golden_apple', 'carrot', 'pumpkin_pie',
  'cooked_rabbit', 'dried_kelp', 'melon_slice', 'sweet_berries'
];

// Funkcja sprawdzająca głód i zjadająca jedzenie z ekwipunku
async function sprawdzGlod() {
  if (czyJe) return;

  // W Minecraftcie pasek głodu ma max 20 punktów (10 udek). Przy 16 lub mniej bot zaczyna jeść.
  if (bot.food <= 16) {
    // Szuka pierwszego pasującego jedzenia w całym ekwipunku (pasek + plecak)
    const jedzenie = bot.inventory.items().find(item => listaJedzenia.includes(item.name));

    if (jedzenie) {
      czyJe = true;
      console.log(`Glodny (${bot.food}/20). Jem: ${jedzenie.name}...`);
      try {
        // Przenosi jedzenie na aktywny slot / rękę i zjada
        await bot.equip(jedzenie, 'hand');
        await bot.consume();
        console.log(`Zjedzono! Aktualny glod: ${bot.food}/20`);
      } catch (err) {
        console.log('Nie udalo sie zjesc:', err.message);
      } finally {
        czyJe = false;
      }
    } else {
      console.log('Bot jest glodny, ale brak jedzenia w ekwipunku!');
    }
  }
}

bot.once('spawn', () => {
  console.log('Bot polaczyl sie z serwerem. Rozpoczynam logowanie...');

  // Co 2 sekundy sprawdza też poziom głodu (np. po regeneracji serc)
  setInterval(() => {
    if (etap === 'KOPANIE') {
      sprawdzGlod();
    }
  }, 2000);

  petlaLogowania = setInterval(() => {
    if (etap === 'LOGOWANIE') {
      bot.chat('/login qi3vTh.fxqi3vTh.fx');
      console.log('Wyslano /login');
    }
  }, 2000);
});

bot.on('forcedMove', async () => {
  // PO PIERWSZEJ TELEPORTACJI (po zalogowaniu)
  if (etap === 'LOGOWANIE') {
    etap = 'LOBBY_AKCJA';
    clearInterval(petlaLogowania);
    console.log('Przeteleportowano po loginie! Zaczynam szalony ruch przez 5 sekund...');

    bot.setControlState('forward', true);
    bot.setControlState('sprint', true);
    bot.setControlState('jump', true);

    const szalonaGlowa = setInterval(() => {
      const losowyYaw = (Math.random() * Math.PI * 2) - Math.PI;
      const losowyPitch = (Math.random() * Math.PI) - (Math.PI / 2);
      bot.look(losowyYaw, losowyPitch, true);
    }, 150);

    await czekaj(5000);

    clearInterval(szalonaGlowa);
    bot.clearControlStates();
    console.log('Koniec ruchu. Klikam prawy przycisk myszy...');

    bot.activateItem();
  }

  // PO DRUGIEJ TELEPORTACJI (po kliknięciu bloku trawy)
  else if (etap === 'WYBOR_TRYBU') {
    etap = 'HOME';
    console.log('Przeteleportowano na tryb! Wpisuje /home co 2 sekundy...');

    petlaHome = setInterval(() => {
      if (etap === 'HOME') {
        bot.chat('/home');
        console.log('Wyslano /home');
      }
    }, 2000);
  }

  // PO TRZECIEJ TELEPORTACJI (po /home) -> CIĄGŁE TRZYMANIE LPM (KOPANIE)
  else if (etap === 'HOME') {
    etap = 'KOPANIE';
    clearInterval(petlaHome);
    console.log('Jestem na /home! Trzymam lewy przycisk myszy (ciągłe kopanie)...');

    trzymajLewyPrzycisk();
  }
});

// Funkcja symulująca ciągłe trzymanie LPM na bloku przed botem
async function trzymajLewyPrzycisk() {
  while (etap === 'KOPANIE') {
    // Jeśli bot właśnie je, wstrzymuje kopanie na 200 ms, żeby nie przerwać jedzenia
    if (czyJe) {
      await czekaj(200);
      continue;
    }

    const blok = bot.blockAtCursor(4.5);

    if (blok && bot.canDigBlock(blok)) {
      try {
        await bot.dig(blok, true);
      } catch (err) {
        await czekaj(100);
      }
    } else {
      bot.swingArm('right');
      await czekaj(100);
    }
  }
}

// Obsługa menu po PPM -> kliknięcie w blok trawy
bot.on('windowOpen', async (window) => {
  if (etap === 'LOBBY_AKCJA') {
    console.log('Otwarto okno menu. Szukam bloku trawy...');
    await czekaj(500);

    const blokTrawy = window.slots.find(item => item && item.name === 'grass_block');

    if (blokTrawy) {
      etap = 'WYBOR_TRYBU';
      console.log(`Znaleziono blok trawy na slocie ${blokTrawy.slot}. Klikam!`);
      await bot.clickWindow(blokTrawy.slot, 0, 0);
    } else {
      console.log('Nie znaleziono bloku trawy w tym oknie!');
    }
  }
});

bot.on('messagestr', (msg) => console.log('[CZAT]:', msg));
bot.on('kicked', (reason) => console.log('[WYRZUCONO]:', reason));
bot.on('error', (err) => console.log('[BLAD]:', err));
