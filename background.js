// yokatlas SPA'ya geçti, lisans.php / onlisans.php / netler-tablo.php sayfaları artık yok
// eski kod diger dizinde
const DERS_ADLARI = {
    tytTrkNet: "Türkçe",
    tytSosNet: "Sosyal",
    tytMatNet: "Matematik",
    tytFenNet: "Fen",
    aytMatNet: "Matematik",
    aytFizNet: "Fizik",
    aytKimNet: "Kimya",
    aytBioNet: "Biyoloji",
    aytTdeNet: "Edebiyat",
    aytTrh1Net: "Tarih-1",
    aytCog1Net: "Coğrafya-1",
    aytTrh2Net: "Tarih-2",
    aytCog2Net: "Coğrafya-2",
    aytFelNet: "Felsefe",
    aytDinNet: "Din",
    ydtYdilNet: "Yabancı Dil"
}

const yuvarla = sayi => +(+sayi).toFixed(2)

function netGruplari(kayit) {
    return ["tyt", "ayt", "ydt"]
        .map(prefix => {
            const dersler = Object.keys(kayit).filter(k => k.startsWith(prefix) && k.endsWith("Net"))
            const toplam = dersler.reduce((t, k) => t + (+kayit[k] || 0), 0)
            return { ad: prefix.toUpperCase(), dersler, toplam }
        })
        .filter(grup => grup.dersler.length > 0)
}

function detayMetni(kayit, gruplar) {
    const satirlar = []
    for (const grup of gruplar) {
        satirlar.push(`${grup.ad}: ${yuvarla(grup.toplam)}`)
        for (const ders of grup.dersler) satirlar.push(`   ${DERS_ADLARI[ders] || ders}: ${yuvarla(kayit[ders])}`)
    }
    satirlar.push(`OBP: ${kayit.obp ?? "-"}`)
    satirlar.push(`Katsayı: ${kayit.katsayi ?? "-"}`)
    return satirlar.join("\n")
}

let tooltip

function tooltipGoster(e) {
    if (!tooltip) {
        tooltip = document.createElement("div")
        tooltip.style.cssText = "position:fixed;z-index:99999;display:none;white-space:pre;pointer-events:none;" +
            "background:#1f2937;color:#fff;font-size:12px;line-height:1.5;padding:8px 12px;border-radius:6px;" +
            "box-shadow:0 4px 12px rgba(0,0,0,.25);font-family:inherit"
        document.body.appendChild(tooltip)
    }
    tooltip.textContent = e.currentTarget.dataset.detay
    tooltip.style.display = "block"

    const r = e.currentTarget.getBoundingClientRect()
    const h = tooltip.offsetHeight
    tooltip.style.left = Math.max(8, r.left + r.width / 2 - tooltip.offsetWidth / 2) + "px"
    tooltip.style.top = (r.bottom + 6 + h > window.innerHeight ? r.top - 6 - h : r.bottom + 6) + "px"
}

function tooltipGizle() {
    if (tooltip) tooltip.style.display = "none"
}

window.addEventListener("scroll", tooltipGizle, true)

async function netleriGoster() {
    const table = document.querySelector("table.p-datatable-table")
    if (!table) return

    const basliklar = [...table.querySelectorAll("thead th")].map(th => th.innerText.trim())
    const kodIndex = basliklar.indexOf("Program Kodu")
    const programIndex = basliklar.indexOf("Program")
    if (kodIndex === -1 || programIndex === -1) return

    const satirlar = [...table.querySelectorAll("tbody tr")]
    const kodlar = satirlar
        .map(tr => parseInt(tr.children[kodIndex]?.innerText.trim()))
        .filter(Boolean)
    if (kodlar.length === 0) return

    const res = await fetch("/api/netler/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filters: { kilavuzKodu: kodlar }, page: 0, size: kodlar.length * 5 })
    }).then(r => r.json())

    // API her program için birkaç yıl dönüyor, modal en yeni yılı gösteriyor
    const enYeni = {}
    for (const kayit of res.content || []) {
        const mevcut = enYeni[kayit.kilavuzKodu]
        if (!mevcut || kayit.yil > mevcut.yil) enYeni[kayit.kilavuzKodu] = kayit
    }

    for (const tr of satirlar) {
        const hucre = tr.children[programIndex]
        if (!hucre) continue
        hucre.querySelector(".yan-net")?.remove()

        const kayit = enYeni[parseInt(tr.children[kodIndex].innerText.trim())]
        const div = document.createElement("div")
        div.className = "yan-net"
        div.style.cssText = "margin-top:4px;font-size:12px;font-weight:600;color:#2e7d32"
        if (kayit) {
            const gruplar = netGruplari(kayit)
            div.textContent = gruplar.map(g => `${g.ad}: ${yuvarla(g.toplam)}`).join(" - ") + ` (${kayit.yil})`
            div.dataset.detay = detayMetni(kayit, gruplar)
            div.style.cursor = "help"
            div.addEventListener("mouseenter", tooltipGoster)
            div.addEventListener("mouseleave", tooltipGizle)
        } else {
            div.textContent = "Net verisi yok"
        }
        hucre.appendChild(div)
    }
}

function butonEkle() {
    if (document.getElementById("yan-net-btn")) return
    const kolonlarBtn = [...document.querySelectorAll("button")].find(b => b.innerText.trim() === "Kolonlar")
    if (!kolonlarBtn) return

    const bttn = document.createElement("button")
    bttn.id = "yan-net-btn"
    bttn.type = "button"
    bttn.className = kolonlarBtn.className
    bttn.style.marginLeft = "8px"
    bttn.style.backgroundColor = "#2e7d32"
    bttn.style.borderColor = "#2e7d32"
    bttn.textContent = "Netleri Göster"
    bttn.addEventListener("click", async () => {
        bttn.disabled = true
        try { await netleriGoster() }
        catch (error) { console.log("yök atlas net toplama:", error) }
        bttn.disabled = false
    })
    kolonlarBtn.after(bttn)
}

// SPA, butonun bağlı olduğu toolbar sonradan render ediliyor ve yeniden çizilebiliyor
new MutationObserver(butonEkle).observe(document.body, { childList: true, subtree: true })
butonEkle()

