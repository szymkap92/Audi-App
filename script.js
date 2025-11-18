// Berechnungshistorie
let calculationHistory = [];

// Definicja przerw nocnych (tylko dla nocnej zmiany)
const nightShiftBreaks = [
  {
    start: { hour: 23, minute: 45 },
    end: { hour: 0, minute: 0 },
    duration: 15,
  }, // 23:45 - 00:00 (15 min)
  { start: { hour: 2, minute: 0 }, end: { hour: 2, minute: 28 }, duration: 28 }, // 02:00 - 02:28 (28 min)
  {
    start: { hour: 4, minute: 30 },
    end: { hour: 4, minute: 45 },
    duration: 15,
  }, // 04:30 - 04:45 (15 min)
];

// Funkcja pomocnicza do tworzenia daty z godziną i minutą
function createTimeOnDate(baseDate, hour, minute) {
  const date = new Date(baseDate);
  date.setHours(hour, minute, 0, 0);
  return date;
}

// Funkcja sprawdzająca, czy czas jest w zakresie przerwy
function isTimeInBreak(time, breakDef, baseDate) {
  let breakStart = createTimeOnDate(
    baseDate,
    breakDef.start.hour,
    breakDef.start.minute
  );
  let breakEnd = createTimeOnDate(
    baseDate,
    breakDef.end.hour,
    breakDef.end.minute
  );

  // Jeśli przerwa przechodzi przez północ (jak 23:45 - 00:00)
  if (
    breakDef.end.hour < breakDef.start.hour ||
    (breakDef.end.hour === breakDef.start.hour &&
      breakDef.end.minute < breakDef.start.minute)
  ) {
    breakEnd.setDate(breakEnd.getDate() + 1);
  }

  return time >= breakStart && time < breakEnd;
}

// Funkcja obliczająca czas zakończenia z uwzględnieniem przerw
function calculateEndTimeWithBreaks(startTime, durationMinutes) {
  let currentTime = new Date(startTime);
  let totalBreakTime = 0;
  let previousBreakTime = -1;

  // Powtarzaj aż czas przerwy się ustabilizuje (bo dodanie czasu przerwy może spowodować wejście w kolejną przerwę)
  while (previousBreakTime !== totalBreakTime) {
    previousBreakTime = totalBreakTime;
    totalBreakTime = 0;

    // Oblicz tymczasowy czas zakończenia z aktualnym czasem przerwy
    const tempEndTime = new Date(
      currentTime.getTime() + (durationMinutes + previousBreakTime) * 60000
    );

    // Sprawdź każdą przerwę
    for (const breakDef of nightShiftBreaks) {
      // Sprawdź przerwę dla dnia początkowego i następnego (na wypadek przejścia przez północ)
      for (let dayOffset = 0; dayOffset <= 1; dayOffset++) {
        let breakStart = createTimeOnDate(
          currentTime,
          breakDef.start.hour,
          breakDef.start.minute
        );
        let breakEnd = createTimeOnDate(
          currentTime,
          breakDef.end.hour,
          breakDef.end.minute
        );

        // Dodaj offset dnia
        breakStart.setDate(breakStart.getDate() + dayOffset);
        breakEnd.setDate(breakEnd.getDate() + dayOffset);

        // Jeśli przerwa przechodzi przez północ
        if (
          breakDef.end.hour < breakDef.start.hour ||
          (breakDef.end.hour === breakDef.start.hour &&
            breakDef.end.minute < breakDef.start.minute)
        ) {
          breakEnd.setDate(breakEnd.getDate() + 1);
        }

        // Sprawdź, czy przerwa nachodzi na zakres czasu pracy
        // Przerwa jest w zakresie, jeśli:
        // - start przerwy jest przed końcem pracy i koniec przerwy jest po początku pracy
        if (breakStart < tempEndTime && breakEnd > currentTime) {
          // Oblicz faktyczny początek i koniec przecięcia
          const overlapStart =
            breakStart > currentTime ? breakStart : currentTime;
          const overlapEnd = breakEnd < tempEndTime ? breakEnd : tempEndTime;

          // Jeśli jest przecięcie, dodaj czas
          if (overlapEnd > overlapStart) {
            const overlapMinutes = (overlapEnd - overlapStart) / 60000;
            totalBreakTime += Math.round(overlapMinutes);
          }
        }
      }
    }
  }

  // Zwróć końcowy czas z uwzględnieniem przerw
  return {
    endTime: new Date(
      currentTime.getTime() + (durationMinutes + totalBreakTime) * 60000
    ),
    breakTime: totalBreakTime,
  };
}

// Historie aus localStorage beim Start laden
window.addEventListener("DOMContentLoaded", () => {
  loadHistory();
  displayHistory();
});

// Hauptberechnungsfunktion
function calculate() {
  // Werte aus Eingabefeldern abrufen
  const carNumber = parseInt(document.getElementById("carNumber").value);
  const cartNumber = parseInt(document.getElementById("cartNumber").value);
  const timeInput = document.getElementById("time").value;

  // Eingabevalidierung
  if (!carNumber || !cartNumber || !timeInput) {
    alert("Bitte füllen Sie alle Felder aus!");
    return;
  }

  if (carNumber < 1 || carNumber > 999) {
    alert("Die Fahrzeugnummer muss zwischen 1 und 999 liegen!");
    return;
  }

  if (cartNumber < 1 || cartNumber > 999) {
    alert("Die Produkttakt-Nummer muss zwischen 1 und 999 liegen!");
    return;
  }

  // Zeitkonvertierung (Format: Minuten.Sekunden)
  const time = parseFloat(timeInput);

  if (isNaN(time) || time <= 0) {
    alert("Bitte geben Sie eine gültige Zeit ein (z.B. 1.3)!");
    return;
  }

  // Berechnung nach Formel: (Nummer am Wagen - Fahrzeugnummer) * Zeit
  const difference = cartNumber - carNumber;
  const totalMinutes = difference * time;

  // Ergebnis in Stunden und Minuten umrechnen
  const hours = Math.floor(totalMinutes / 60);
  const minutes = Math.round(totalMinutes % 60);

  // Berechne die Endzeit mit Berücksichtigung der Pausen
  const now = new Date();
  const endTimeData = calculateEndTimeWithBreaks(now, totalMinutes);
  const endTime = endTimeData.endTime;
  const breakTime = endTimeData.breakTime;
  const endTimeString = endTime.toLocaleTimeString("de-DE", {
    hour: "2-digit",
    minute: "2-digit",
  });

  // Ergebnis anzeigen
  displayResult(totalMinutes, hours, minutes, endTimeString, breakTime);

  // Zur Historie hinzufügen
  addToHistory({
    carNumber,
    cartNumber,
    time,
    result: totalMinutes,
    hours,
    minutes,
    timestamp: new Date().toLocaleString("de-DE"),
    endTime: endTimeString,
    breakTime: breakTime,
  });

  // Historie speichern
  saveHistory();
}

// Ergebnis anzeigen
function displayResult(totalMinutes, hours, minutes, endTimeString, breakTime) {
  const resultValue = document.getElementById("resultValue");
  const resultDetails = document.getElementById("resultDetails");

  if (totalMinutes < 0) {
    resultValue.textContent = "⚠️ Fehler";
    resultDetails.textContent =
      "Die Nummer am Wagen muss größer sein als die Fahrzeugnummer am Band";
    resultValue.style.color = "#dc3545";
    return;
  }

  resultValue.style.color = "#1e3a8a";

  // Hauptergebnis: Godzina zakończenia (priorytet)
  resultValue.textContent = `${endTimeString} Uhr`;

  // Szczegóły: Czas oczekiwania z informacją o przerwach
  let detailsText = "";
  if (hours > 0) {
    detailsText = `Wartezeit: ${hours}h ${minutes}min (${totalMinutes.toFixed(
      2
    )} Minuten)`;
  } else {
    detailsText =
      `Wartezeit: ${minutes} Minuten` +
      (totalMinutes !== minutes ? ` (${totalMinutes.toFixed(2)} min)` : "");
  }

  // Dodaj informację o przerwach, jeśli były uwzględnione
  if (breakTime > 0) {
    detailsText += ` | Pausen: ${breakTime} min`;
  }

  resultDetails.textContent = detailsText;
}

// Berechnung zur Historie hinzufügen
function addToHistory(calculation) {
  calculationHistory.unshift(calculation);

  // Historie auf die letzten 10 Berechnungen begrenzen
  if (calculationHistory.length > 10) {
    calculationHistory = calculationHistory.slice(0, 10);
  }

  displayHistory();
}

// Historie anzeigen
function displayHistory() {
  const historyList = document.getElementById("historyList");

  if (calculationHistory.length === 0) {
    historyList.innerHTML = '<p class="empty-history">Keine Historie</p>';
    return;
  }

  historyList.innerHTML = "";

  calculationHistory.forEach((calc, index) => {
    const historyItem = document.createElement("div");
    historyItem.className = "history-item";

    const hours = calc.hours || 0;
    const minutes = calc.minutes || 0;
    const waitTime =
      hours > 0 ? `${hours}h ${minutes}min` : `${minutes} Minuten`;

    // Priorytet: Godzina zakończenia
    const displayResult = calc.endTime ? `Ende: ${calc.endTime} Uhr` : waitTime;

    // Dodaj informację o przerwach, jeśli istnieje
    const breakInfo =
      calc.breakTime && calc.breakTime > 0
        ? ` | Pausen: ${calc.breakTime} min`
        : "";

    historyItem.innerHTML = `
            <div class="history-item-main">
                <div class="history-item-result">${displayResult}</div>
                <div class="history-item-time">${calc.timestamp}</div>
            </div>
            <div class="history-item-details">
                Wartezeit: ${waitTime} | Fahrzeug: ${calc.carNumber} | Wagen: ${calc.cartNumber} | Zeit: ${calc.time}${breakInfo}
            </div>
        `;

    historyList.appendChild(historyItem);
  });
}

// Historie löschen
function clearHistory() {
  if (calculationHistory.length === 0) {
    return;
  }

  if (confirm("Möchten Sie die Historie wirklich löschen?")) {
    calculationHistory = [];
    saveHistory();
    displayHistory();
  }
}

// Historie in localStorage speichern
function saveHistory() {
  try {
    localStorage.setItem("audiAppHistory", JSON.stringify(calculationHistory));
  } catch (e) {
    console.error("Fehler beim Speichern der Historie:", e);
  }
}

// Historie aus localStorage laden
function loadHistory() {
  try {
    const saved = localStorage.getItem("audiAppHistory");
    if (saved) {
      calculationHistory = JSON.parse(saved);
    }
  } catch (e) {
    console.error("Fehler beim Laden der Historie:", e);
    calculationHistory = [];
  }
}

// Enter-Taste in Eingabefeldern behandeln
document.addEventListener("DOMContentLoaded", () => {
  const inputs = document.querySelectorAll("input");
  inputs.forEach((input) => {
    input.addEventListener("keypress", (e) => {
      if (e.key === "Enter") {
        calculate();
      }
    });
  });
});

// Zeiteingabe-Validierung
document.getElementById("time").addEventListener("input", (e) => {
  let value = e.target.value;
  // Komma durch Punkt ersetzen
  value = value.replace(",", ".");
  e.target.value = value;
});
