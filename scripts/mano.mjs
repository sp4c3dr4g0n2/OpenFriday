// Compila l'aiutante per Windows con il compilatore che Windows ha già, prima di fare il pacchetto.
import path from 'node:path'; import { compila } from '../server/windows/mano.js';
if (process.platform !== 'win32') { console.error('This step only runs on Windows.'); process.exit(1); } console.log('Compiled', await compila(path.resolve('server/windows/Mano.exe'))); process.exit(0);
