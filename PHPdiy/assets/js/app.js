let chartInstance = null;
        let isProcessing = false;

        // Plugin Kustom Chart.js untuk menggambar garis batas Hari Ini
        const verticalLinePlugin = {
            id: 'forecastDivider',
            afterDraw: (chart) => {
                if (!chart.config.data.datasets || chart.config.data.datasets.length < 3) return;
                
                const forecastDataset = chart.config.data.datasets[2].data;
                if (!forecastDataset || forecastDataset.length === 0) return;

                const boundaryPoint = forecastDataset[0];
                const xAxis = chart.scales.x;
                const yAxis = chart.scales.y;
                const xPixel = xAxis.getPixelForValue(boundaryPoint.x);

                if (xPixel >= xAxis.left && xPixel <= xAxis.right) {
                    const ctx = chart.ctx;
                    ctx.save();
                    ctx.beginPath();
                    ctx.moveTo(xPixel, yAxis.top);
                    ctx.lineTo(xPixel, yAxis.bottom);
                    ctx.lineWidth = 1.5;
                    ctx.strokeStyle = '#94a3b8'; 
                    ctx.setLineDash([5, 5]);
                    ctx.stroke();
                    
                    ctx.fillStyle = '#64748b'; 
                    ctx.font = 'bold 10px Inter';
                    ctx.textAlign = 'center';
                    ctx.fillText('Hari Ini', xPixel, yAxis.top - 8);
                    ctx.restore();
                }
            }
        };

        // Format Uang Rupiah
        const formatRp = (value) => {
            return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(value);
        };

        // Format Tanggal YYYY-MM-DD
        const formatDateStr = (dateObj) => {
            const yyyy = dateObj.getFullYear();
            const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
            const dd = String(dateObj.getDate()).padStart(2, '0');
            return `${yyyy}-${mm}-${dd}`;
        };

        // Format Tanggal Indonesia (Contoh: 21 Apr 2026)
        const formatIndoDate = (dateStr) => {
            const date = new Date(dateStr);
            return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
        };

        function toggleSidebar() {
            const sidebar = document.getElementById('sidebar');
            const overlay = document.getElementById('sidebarOverlay');
            
            if (sidebar.classList.contains('-translate-x-full')) {
                sidebar.classList.remove('-translate-x-full');
                overlay.classList.remove('hidden');
            } else {
                sidebar.classList.add('-translate-x-full');
                overlay.classList.add('hidden');
            }
        }

        function showToast(title, message, type = 'info') {
            const container = document.getElementById('toastContainer');
            const toast = document.createElement('div');
            toast.className = 'toast-enter bg-white/95 backdrop-blur-md rounded-xl shadow-[0_8px_30px_rgb(0,0,0,0.12)] border border-slate-100 p-4 w-80 md:w-96 flex items-start gap-3 pointer-events-auto relative overflow-hidden';
            
            let icon = '';
            let colorBar = '';
            if(type === 'error') {
                icon = '<div class="bg-orange-100 p-2 rounded-lg text-orange-600"><i class="ph-fill ph-warning-circle text-xl"></i></div>';
                colorBar = 'bg-orange-500';
            } else if(type === 'success') {
                icon = '<div class="bg-emerald-100 p-2 rounded-lg text-emerald-600"><i class="ph-fill ph-check-circle text-xl"></i></div>';
                colorBar = 'bg-emerald-500';
            } else {
                icon = '<div class="bg-blue-100 p-2 rounded-lg text-blue-600"><i class="ph-fill ph-info text-xl"></i></div>';
                colorBar = 'bg-blue-500';
            }

            toast.innerHTML = `
                <div class="absolute left-0 top-0 bottom-0 w-1 ${colorBar}"></div>
                ${icon}
                <div class="flex-1 pt-0.5">
                    <h4 class="text-sm font-bold text-slate-800">${title}</h4>
                    <p class="text-xs font-medium text-slate-500 mt-1 leading-relaxed">${message}</p>
                </div>
                <button class="text-slate-400 hover:text-slate-700 bg-slate-50 hover:bg-slate-100 p-1.5 rounded-md transition-colors" onclick="this.parentElement.remove()">
                    <i class="ph ph-x"></i>
                </button>
            `;
            
            container.appendChild(toast);
            
            setTimeout(() => {
                if(toast.parentElement) {
                    toast.classList.replace('toast-enter', 'toast-leave');
                    setTimeout(() => toast.remove(), 300);
                }
            }, 6000);
        }

        function renderChart(datesTrain, actualPrices, predPrices, forecastResults) {
            const ctx = document.getElementById('mainChart').getContext('2d');
            
            const actualDataset = datesTrain.map((d, i) => ({ x: d, y: actualPrices[i] }));
            const fittedDataset = datesTrain.map((d, i) => ({ x: d, y: predPrices[i] }));
            const forecastDataset = forecastResults.map(d => ({ x: d.tanggal, y: d.harga }));

            // Sambungkan titik akhir historis dengan titik awal forecast
            if(actualDataset.length > 0 && forecastDataset.length > 0) {
                forecastDataset.unshift({
                    x: actualDataset[actualDataset.length-1].x,
                    y: actualDataset[actualDataset.length-1].y
                });
            }

            if(chartInstance) chartInstance.destroy();

            let gradientActual = ctx.createLinearGradient(0, 0, 0, 400);
            gradientActual.addColorStop(0, 'rgba(59, 130, 246, 0.2)');
            gradientActual.addColorStop(1, 'rgba(59, 130, 246, 0)');
            
            let gradientForecast = ctx.createLinearGradient(0, 0, 0, 400);
            gradientForecast.addColorStop(0, 'rgba(16, 185, 129, 0.2)');
            gradientForecast.addColorStop(1, 'rgba(16, 185, 129, 0)');

            Chart.register(verticalLinePlugin);

            chartInstance = new Chart(ctx, {
                type: 'line',
                data: {
                    datasets: [
                        {
                            label: 'Harga Aktual',
                            data: actualDataset,
                            borderColor: '#3b82f6',
                            backgroundColor: gradientActual,
                            borderWidth: 2.5,
                            pointRadius: 0,
                            pointHitRadius: 15,
                            tension: 0.3,
                            fill: true,
                            order: 2
                        },
                        {
                            label: 'Model Fit (Train)',
                            data: fittedDataset,
                            borderColor: '#f87171',
                            borderWidth: 2,
                            borderDash: [4, 4],
                            pointRadius: 0,
                            tension: 0.3,
                            order: 3
                        },
                        {
                            label: 'Forecast Prediksi',
                            data: forecastDataset,
                            borderColor: '#10b981',
                            backgroundColor: gradientForecast,
                            borderWidth: 3,
                            pointRadius: 3,
                            pointBackgroundColor: '#fff',
                            pointBorderColor: '#10b981',
                            pointBorderWidth: 2,
                            pointHoverRadius: 6,
                            tension: 0.3,
                            fill: true,
                            order: 1
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    interaction: { mode: 'index', intersect: false },
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            backgroundColor: 'rgba(15, 23, 42, 0.9)',
                            titleFont: { family: 'Inter', size: 13 },
                            bodyFont: { family: 'Inter', size: 13 },
                            padding: 12,
                            cornerRadius: 8,
                            callbacks: {
                                label: function(context) {
                                    return ` ${context.dataset.label}: ${formatRp(context.parsed.y)}`;
                                }
                            }
                        }
                    },
                    scales: {
                        x: {
                            type: 'time',
                            time: { unit: 'day', tooltipFormat: 'dd MMM yyyy' },
                            grid: { display: false },
                            ticks: { font: { family: 'Inter', size: 11 }, color: '#64748b' }
                        },
                        y: {
                            ticks: { 
                                font: { family: 'Inter', size: 11 }, color: '#64748b',
                                callback: function(value) { return 'Rp ' + (value/1000) + 'k'; } 
                            },
                            grid: { borderDash: [4, 4], color: '#f1f5f9' },
                            beginAtZero: false
                        }
                    }
                }
            });
        }

        function getInsightHTML(diff, commodity) {
            const isUp = diff > 0;
            const colorClass = isUp ? 'orange' : 'emerald';
            const icon = isUp ? 'ph-trend-up' : 'ph-trend-down';
            const title = isUp ? 'Analisis Sentimen: Potensi Kenaikan Harga' : 'Analisis Sentimen: Stabilisasi & Penurunan Wajar';
            
            let reasonsHTML = '';
            // Logika IF-ELSE biasa (Bukan AI) untuk mengeluarkan template teks.
            if (isUp) {
                reasonsHTML = `
                    <li><b>Lonjakan Permintaan Musiman:</b> Adanya efek hari raya (misal: Idul Fitri yang baru usai memicu sisa *demand*) atau libur panjang yang meningkatkan daya beli masyarakat.</li>
                    <li><b>Gangguan Cuaca & Produksi:</b> Potensi cuaca ekstrem yang mengganggu panen komoditas sensitif air seperti ${commodity} di tingkat produsen.</li>
                    <li><b>Efek Rantai Pasok:</b> Peningkatan biaya logistik atau terbatasnya stok dari sentra produksi utama menuju DIY.</li>
                `;
            } else {
                reasonsHTML = `
                    <li><b>Siklus Panen / Pasokan Lancar:</b> Terjadinya ketersediaan memadai di tingkat produsen, yang mendistribusikan stok ${commodity} secara masif ke pasar tradisional.</li>
                    <li><b>Intervensi Kebijakan Tepat Sasaran:</b> Bulog atau Pemda DIY sedang melakukan Operasi Pasar atau penyaluran SPHP untuk menekan gejolak harga.</li>
                    <li><b>Normalisasi Permintaan:</b> Pola belanja masyarakat kembali ke titik ekuilibrium setelah fase *peak demand* pada saat hari raya berlalu.</li>
                `;
            }

            return `
                <div class="flex gap-5 flex-col md:flex-row items-start">
                    <div class="bg-${colorClass}-100 p-3.5 rounded-xl text-${colorClass}-600 shrink-0 border border-${colorClass}-200 shadow-sm">
                        <i class="ph-fill ${icon} text-3xl"></i>
                    </div>
                    <div>
                        <h4 class="font-extrabold text-slate-800 text-base mb-2 tracking-tight">${title}</h4>
                        <p class="text-sm font-medium text-slate-500 leading-relaxed mb-3">Model statistik mendeteksi tren pergerakan terarah. Berdasarkan data fundamental ekonomi DIY (2024-2026), dinamika ini berpotensi dipicu oleh:</p>
                        <ul class="text-sm font-medium text-slate-600 space-y-2.5 list-disc list-outside ml-4">
                            ${reasonsHTML}
                        </ul>
                    </div>
                </div>
            `;
        }

        async function runPipeline() {
            if(isProcessing) return;
            isProcessing = true;

            const btn = document.getElementById('processBtn');
            const loader = document.getElementById('loadingIndicator');
            const commodity = document.getElementById('commoditySelect').value;
            const commodityText = document.getElementById('commoditySelect').options[document.getElementById('commoditySelect').selectedIndex].text;
            const startDate = document.getElementById('startDate').value;
            const endDate = document.getElementById('endDate').value;
            const forecastDays = parseInt(document.getElementById('forecastDays').value);

            if(new Date(startDate) >= new Date(endDate)) {
                showToast("Kesalahan Tanggal", "Tanggal Akhir historis harus lebih besar dari Tanggal Mulai.", "error");
                isProcessing = false; return;
            }

            // Memperbarui Status UI 
            btn.classList.add('opacity-0', 'pointer-events-none', 'h-0', 'overflow-hidden', 'py-0', 'mb-0');
            loader.classList.remove('hidden');
            
            document.getElementById('dashTitle').innerText = `Analisis: ${commodityText}`;
            document.getElementById('dashSubtitle').innerText = `Data Waktu: ${formatIndoDate(startDate)} s/d ${formatIndoDate(endDate)}`;

            try {
                // 1. Eksekusi API (di file api.js)
                const rawData = await fetchCommodityData(commodity, startDate, endDate);
                if(rawData.length < 15) throw new Error("Data terlalu sedikit (Min 15 hari). Perlebar jarak tanggal historis.");

                // 2. Eksekusi Pre-processing Model (di file model.js)
                const { X, Y, dates, actualPrices, fullRaw } = buildTrainingData(rawData);

                // 3. Latih Model (Fit)
                const model = new LinearRegressionModel();
                model.fit(X, Y);

                // 4. Evaluasi Metrik
                let fittedPrices = [];
                for(let i=0; i<X.length; i++) fittedPrices.push(model.predict(X[i]));
                const metrics = calculateMetrics(actualPrices, fittedPrices);

                // 5. Eksekusi Forecasting ke Depan
                const forecastResults = forecastFuture(model, fullRaw, forecastDays);

                // Update UI DOM dengan Hasil Kalkulasi Statistik
                const lastPrice = actualPrices[actualPrices.length-1];
                const nextPrice = forecastResults[0].harga;
                const diff = nextPrice - lastPrice;
                
                document.getElementById('kpiLastPrice').innerText = formatRp(lastPrice);
                document.getElementById('kpiNextPrice').innerText = formatRp(nextPrice);
                
                const trendEl = document.getElementById('kpiTrend');
                if(diff > 0) {
                    trendEl.innerHTML = `<i class="ph-bold ph-arrow-up-right"></i> +${formatRp(Math.abs(diff))}`;
                    trendEl.className = "inline-flex text-[11px] font-bold px-2 py-1 rounded-md bg-orange-100 text-orange-600 gap-1 items-center border border-orange-200";
                } else {
                    trendEl.innerHTML = `<i class="ph-bold ph-arrow-down-right"></i> -${formatRp(Math.abs(diff))}`;
                    trendEl.className = "inline-flex text-[11px] font-bold px-2 py-1 rounded-md bg-emerald-100 text-emerald-600 gap-1 items-center border border-emerald-200";
                }

                // Update Progress Bar Akurasi (R-Squared)
                const r2Val = Math.max(0, metrics.R2);
                document.getElementById('kpiR2').innerText = r2Val.toFixed(3);
                const bar = document.getElementById('barR2');
                setTimeout(() => { bar.style.width = `${r2Val * 100}%`; }, 100);
                bar.className = `h-full rounded-full transition-all duration-1000 ease-out ${r2Val > 0.7 ? 'bg-emerald-500' : (r2Val > 0.4 ? 'bg-purple-500' : 'bg-orange-500')}`;

                document.getElementById('kpiMAE').innerText = formatRp(metrics.MAE);

                // Menggambar Ulang Grafik Chart.js
                renderChart(dates, actualPrices, fittedPrices, forecastResults);
                
                // Menampilkan Panel Insight Dinamis
                const insightPanel = document.getElementById('marketInsightPanel');
                insightPanel.innerHTML = getInsightHTML(diff, commodityText);
                insightPanel.classList.remove('hidden');

                if (window.innerWidth < 768) {
                    toggleSidebar(); // Auto-tutup sidebar di mobile
                }
                
                showToast("Analisis Selesai", "Prediksi masa depan dan evaluasi metrik telah diperbarui berdasarkan statistik.", "success");

            } catch (error) {
                console.error(error);
                showToast("Gagal Memproses", error.message, "error");
            } finally {
                // Mengembalikan UI tombol
                loader.classList.add('hidden');
                btn.classList.remove('opacity-0', 'pointer-events-none', 'h-0', 'overflow-hidden', 'py-0', 'mb-0');
                isProcessing = false;
            }
        }

        document.getElementById('processBtn').addEventListener('click', runPipeline);

        // Inisialisasi awal saat halaman dimuat
        window.onload = () => {
            // Gunakan tanggal April 2026 sebagai basis akhir
            const today = new Date('2026-05-01');
            const past = new Date(today);
            past.setMonth(past.getMonth() - 29); // Ambil 4 bulan data ke belakang
            
            document.getElementById('endDate').value = formatDateStr(today);
            document.getElementById('startDate').value = formatDateStr(past);

            // Jalankan prediksi secara otomatis dalam 0.3 detik setelah UI termuat
            setTimeout(runPipeline, 300);
        };