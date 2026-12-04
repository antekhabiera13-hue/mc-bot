const mineflayer = require('mineflayer');
const http = require('http');

// 1. Mini-serwer WWW dla Rendera (utrzymuje bota przy życiu)
http.createServer((req, res) => {
  res.write("Bot dziala!");
  res.end();
}).listen(8080);

// 2. Konfiguracja serwera i bota
const KONFIG = {
  host: 'anarchia.gg',
  port: 25565,
  username: 'botstupmarlow',
  version: '1.20.4' // <-- Zmień na dokładną wersję serwera
};

const czekaj = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const listaJedzenia = [
  'cooked_beef', 'cooked_porkchop', 'cooked_chicken', 'cooked_mutton',
  'cooked_salmon', 'cooked_cod', 'bread', 'baked_potato', 'apple',
  'golden_apple', 'enchanted_golden_apple', 'carrot', 'pumpkin_pie',
  'cooked_rabbit', 'dried_kelp', 'melon_slice', 'sweet_berries'
];

let bot = null;
let laczyPonownie = false;

function uruchomBota() {
  if (czyJeGlobal) czyJeGlobal = false;
  let etap = 'LOGOWANIE';
  let petlaLogowania = null;
  let petlaHome = null;
  let petlaGlodu = null;
  let czyJe = false;
  let juzPlanujeReconnect = false;

  const zaplanujReconnect = (powod) => {
    if (juzPlanujeReconnect) return;
    juzPlanujeReconnect = true;

    clearInterval(petlaLogowania);
    clearInterval(petlaHome);
    clearInterval(petlaGlodu);

    console.log(`[RECONNECT] ${powod}. Kolejna proba wejscia za 20 sekund...`);
    setTimeout(() => {
      uruchomBota();
    }, 20000); // 20 sekund przerwy - bezpieczne dla limitu anarchia.gg
  };

  async function sprawdzGlod() {
    if (!bot || !bot.food || czyJe) return;

    if (bot.food <= 16) {
      const jedzenie = bot.inventory.items().find(item => listaJedzenia.includes(item.name));

      if (jedzenie) {
        czyJe = true;
        console.log(`Glodny (${bot.food}/20). Jem: ${jedzenie.name}...`);
        try {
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

  async function trzymajLewyPrzycisk() {
    while (etap === 'KOPANIE' && bot && bot.entity) {
      if (czyJe) {
        await czekaj(200);
        continue;
      }

      const blok = bot.blockAtCursor(4.5);

      if (blok && bot.canDigBlock(blok)) {
        try {
          await bot.dig(blok, true);
        } catch (err) {
          await czekaj(150);
        }
      } else {
        bot.swingArm('right');
        await czekaj(150);
      }
    }
  }

  console.log('Laczenie z serwerem...');
  bot = mineflayer.createBot(KONFIG);

  bot.once('spawn', () => {
    console.log('Bot polaczyl sie z serwerem. Rozpoczynam logowanie...');

    petlaGlodu = setInterval(() => {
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
    } else if (etap === 'WYBOR_TRYBU') {
      etap = 'HOME';
      console.log('Przeteleportowano na tryb! Wpisuje /home co 2 sekundy...');

      petlaHome = setInterval(() => {
        if (etap === 'HOME') {
          bot.chat('/home');
          console.log('Wyslano /home');
        }
      }, 2000);
    } else if (etap === 'HOME') {
      etap = 'KOPANIE';
      clearInterval(petlaHome);
      console.log('Jestem na /home! Trzymam lewy przycisk myszy (ciagle kopanie)...');

      trzymajLewyPrzycisk();
    }
  });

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

  bot.on('kicked', (reason) => {
    console.log('[WYRZUCONO]:', reason);
    zaplanujReconnect('Wyrzucono z serwera');
  });

  bot.on('end', (reason) => {
    console.log('[ROZLACZONO]:', reason);
    zaplanujReconnect('Polaczenie zakonczone');
  });

  bot.on('error', (err) => {
    console.log('[BLAD]:', err.message || err);
  });
}

let czyJeGlobal = false;
uruchomBota();
