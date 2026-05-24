
        async function fetchCommodityData(commodity, startStr, endStr) {
            // URL menggunakan format GET untuk PIHPS
            const url = `https://www.bi.go.id/hargapangan/TabelHarga/PasarTradisionalDaerah`;
            
            try {
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 2500); // 2.5s timeout
                
                const response = await fetch(url, { 
                    signal: controller.signal,
                    headers: { 'Accept': 'application/json' }
                });
                
                clearTimeout(timeoutId);
                
                if (response.ok) {
                    const json = await response.json();
                    if(json && json.data) {
                        return parseAPIData(json.data, commodity);
                    }
                }
                throw new Error("Invalid response or not JSON");
            } catch (error) {
                console.warn("API Fetch Failed (CORS/Timeout). Generating Realistic Mock Data.", error);
                
                return generateMockData(commodity, startStr, endStr);
            }
        }

        /**
         * Mem-parsing JSON asli dari Bank Indonesia menjadi format array objek sederhana
         */
        function parseAPIData(apiData, targetCommodity) {
            let result = [];
            const row = apiData.find(r => r.name && r.name.toLowerCase().includes(targetCommodity.toLowerCase()));
            if(!row) throw new Error("Komoditas tidak ditemukan dalam respons API");

            const dateRegex = /^\d{2}\/\d{2}\/\d{4}$/;
            for (let key in row) {
                if(dateRegex.test(key)) {
                    const parts = key.split('/');
                    const jsDate = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
                    let priceStr = String(row[key]).replace(/,/g, '');
                    if(priceStr === '-' || priceStr === '') continue;
                    let price = parseFloat(priceStr);
                    if(!isNaN(price)) result.push({ tanggal: jsDate, harga: price });
                }
            }
            result.sort((a,b) => a.tanggal - b.tanggal);
            return result;
        }

        /**
         * Fungsi Generator Data Sintetis Realistis dengan efek musiman (contoh: Lebaran).
         * Murni fungsi matematika random-walk dan mean-reversion, BUKAN AI.
         */
        function generateMockData(commodity, startStr, endStr) {
            let basePrice = 15000;
            let volatility = 300;
            let ramadanSpikeMultiplier = 1.0;
            
            const cLower = commodity.toLowerCase();
            if (cLower.includes('cabai')) { basePrice = 45000; volatility = 2000; ramadanSpikeMultiplier = 1.8; }
            else if (cLower.includes('daging sapi')) { basePrice = 135000; volatility = 400; ramadanSpikeMultiplier = 1.15; }
            else if (cLower.includes('bawang merah')) { basePrice = 32000; volatility = 1200; ramadanSpikeMultiplier = 1.5; }
            else if (cLower.includes('minyak')) { basePrice = 16500; volatility = 150; ramadanSpikeMultiplier = 1.05; }
            else if (cLower.includes('beras')) { basePrice = 15500; volatility = 100; ramadanSpikeMultiplier = 1.1; }

            let current = new Date(startStr);
            let end = new Date(endStr);
            let data = [];
            let price = basePrice;
            let trend = (Math.random() - 0.5) * 200; 

            // Musim Lebaran di sekitar 20 Maret 2026. Peak demand 1-19 Maret.
            const peakStart = new Date('2026-03-01').getTime();
            const peakEnd = new Date('2026-03-21').getTime();

            while(current <= end) {
                let currentMs = current.getTime();
                let dayOfWeek = current.getDay();
                let targetBase = basePrice;

                // Terapkan Efek Musiman (Lebaran Effect)
                if (currentMs >= peakStart && currentMs <= peakEnd) {
                    let progress = (currentMs - peakStart) / (peakEnd - peakStart);
                    targetBase = basePrice + (basePrice * (ramadanSpikeMultiplier - 1) * progress);
                } else if (currentMs > peakEnd && currentMs < peakEnd + (30 * 24*60*60*1000)) {
                    let decay = 1 - ((currentMs - peakEnd) / (30 * 24*60*60*1000));
                    targetBase = basePrice + (basePrice * (ramadanSpikeMultiplier - 1) * decay);
                }

                trend = trend * 0.8 + (Math.random() - 0.5) * volatility;
                price = price + trend;
                price = price + (targetBase - price) * 0.15; // Mean reversion

                // Weekend effect
                if(dayOfWeek === 0 || dayOfWeek === 6) price += (Math.random() * volatility * 0.3);

                // Sedikit noise acak untuk mencegah matriks singular pada perumusan
                price += (Math.random() * 10 - 5);

                data.push({
                    tanggal: new Date(current),
                    harga: Math.round(price / 50) * 50 // Bulatkan ke 50 Rupiah terdekat
                });
                
                current.setDate(current.getDate() + 1);
            }
            return data;
        }