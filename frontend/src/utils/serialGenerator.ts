import { Product, SerializedUnit } from "../types";

export const DIGIT_TO_LETTER: Record<string, string> = {
  '0': 'O',
  '1': 'A',
  '2': 'B',
  '3': 'C',
  '4': 'D',
  '5': 'E',
  '6': 'F',
  '7': 'G',
  '8': 'H',
  '9': 'I'
};

export const LETTER_TO_DIGIT: Record<string, string> = {
  'O': '0',
  'A': '1',
  'B': '2',
  'C': '3',
  'D': '4',
  'E': '5',
  'F': '6',
  'G': '7',
  'H': '8',
  'I': '9'
};

export const MONTH_NAMES = [
  "JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE",
  "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"
];

export function encodeDigits(numStr: string): string {
  return numStr.split('').map(char => DIGIT_TO_LETTER[char] || char).join('');
}

export function decodeLettersToNum(letters: string): number {
  const numStr = letters.split('').map(char => LETTER_TO_DIGIT[char.toUpperCase()] || '').join('');
  return numStr ? parseInt(numStr, 10) : 0;
}

export function encodeYear(year: number): string {
  const lastTwoDigits = String(year % 100).padStart(2, '0');
  return encodeDigits(lastTwoDigits);
}

export function encodeMonth(month: number): string {
  const monthStr = String(month).padStart(2, '0');
  return encodeDigits(monthStr);
}

export function encodeIndex(index: number): string {
  const indexStr = String(index);
  const padLength = indexStr.length < 2 ? 2 : indexStr.length;
  const padded = indexStr.padStart(padLength, '0');
  return encodeDigits(padded);
}

export function generateUnitNumbers(
  index: number,
  category: string,
  date: Date = new Date()
): { id: string; mfgNumber: string; serialNumber: string } {
  const year = date.getFullYear();
  const monthNumber = date.getMonth() + 1; // 1-indexed
  const monthName = MONTH_NAMES[date.getMonth()]; // e.g. "JUNE"
  const yearShort = String(year % 100).padStart(2, '0');

  // Generate Mfg Number
  const encodedYear = encodeYear(year); // BF for 2026
  const encodedMonth = encodeMonth(monthNumber); // OF for 6th month
  const encodedIndex = encodeIndex(index); // OA for index 1, etc.
  
  const mfgNo = `${encodedYear}${encodedMonth}${encodedIndex}`;

  let srNo = '';
  const isELCB = category.toLowerCase().includes('elcb');
  const isBattery = category.toLowerCase().includes('battery') || category.toLowerCase().includes('tubular');
  const isOnlineUPS = category.toLowerCase().includes('ups') || category.toLowerCase().includes('online');
  const isLED = category.toLowerCase().includes('led');

  if (isELCB || isOnlineUPS) {
    // ELCB & Online UPS: Mfg No is the same as Sr No
    srNo = mfgNo;
  } else if (isBattery || isLED) {
    // Battery or LED: Sr No format like 2026/07 - 01
    const padMonth = String(monthNumber).padStart(2, '0');
    const padIndex = String(index).padStart(2, '0');
    srNo = `${year}/${padMonth} - ${padIndex}`;
  } else {
    // Standard: M2K 26 JUNE 311
    srNo = `M2K ${yearShort} ${monthName} ${index}`;
  }

  let catPrefix = "0";
  const catLower = category.toLowerCase();
  if (catLower.includes('elcb')) {
    catPrefix = "1";
  } else if (catLower.includes('battery') || catLower.includes('tubular')) {
    catPrefix = "2";
  } else if (catLower.includes('stabilizer') || catLower.includes('servo')) {
    catPrefix = "3";
  } else if (catLower.includes('ups') || catLower.includes('online')) {
    catPrefix = "4";
  } else if (catLower.includes('led')) {
    catPrefix = "5";
  } else if (catLower.includes('inverter') || catLower.includes('sine wave')) {
    catPrefix = "9";
  }

  // Generate a compact 12-character Product ID (pid-xxxxxxxx)
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let suffix = '';
  for (let i = 0; i < 8; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  const id = `pid-${suffix}`;

  return {
    id,
    mfgNumber: mfgNo,
    serialNumber: srNo
  };
}

export function parseDateString(dateStr: string): Date {
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1; // 0-indexed
    const day = parseInt(parts[2], 10);
    return new Date(year, month, day);
  }
  return new Date(dateStr);
}

export function getUnitDate(unit: SerializedUnit, product?: Product): Date {
  // 1. Try unit.dateAdded first
  if (unit.dateAdded) {
    return parseDateString(unit.dateAdded);
  }

  // 2. Try to extract from unit.serialNumber
  if (unit.serialNumber) {
    const trimmed = unit.serialNumber.trim();
    
    // Pattern: "M2K 26 JUNE 11"
    if (trimmed.startsWith('M2K')) {
      const parts = trimmed.split(' ');
      if (parts.length >= 4) {
        const yearShort = parseInt(parts[1], 10);
        const year = isNaN(yearShort) ? 2026 : 2000 + yearShort;
        const monthName = parts[2].toUpperCase();
        const monthIndex = MONTH_NAMES.indexOf(monthName);
        const month = monthIndex !== -1 ? monthIndex : 5; // default to June (5)
        
        let day = 30;
        if (product && product.dateAdded) {
          const pDate = parseDateString(product.dateAdded);
          if (pDate.getFullYear() === year && pDate.getMonth() === month) {
            day = pDate.getDate();
          }
        }
        return new Date(year, month, day);
      }
    }

    // Pattern: "2026/06 - 01" (Battery or LED)
    if (trimmed.match(/^\d{4}\/\d{2}\s*-\s*\d+$/)) {
      const parts = trimmed.split('-');
      const dateParts = parts[0].trim().split('/');
      const year = parseInt(dateParts[0], 10);
      const month = parseInt(dateParts[1], 10) - 1; // 0-indexed
      let day = 30;
      if (product && product.dateAdded) {
        const pDate = parseDateString(product.dateAdded);
        if (pDate.getFullYear() === year && pDate.getMonth() === month) {
          day = pDate.getDate();
        }
      }
      return new Date(year, month, day);
    }
  }

  // 3. Try to extract from unit.id: e.g. "8902606..." -> 890 + YY + MM
  if (unit.id && unit.id.startsWith('890') && unit.id.length >= 7) {
    const yy = parseInt(unit.id.substring(3, 5), 10);
    const mm = parseInt(unit.id.substring(5, 7), 10);
    if (!isNaN(yy) && !isNaN(mm)) {
      const year = 2000 + yy;
      const month = mm - 1;
      let day = 30;
      if (product && product.dateAdded) {
        const pDate = parseDateString(product.dateAdded);
        if (pDate.getFullYear() === year && pDate.getMonth() === month) {
          day = pDate.getDate();
        }
      }
      return new Date(year, month, day);
    }
  }

  // 4. Try to extract from unit.mfgNumber (which is encoded letters like "BFOGOA")
  if (unit.mfgNumber && unit.mfgNumber.length >= 6) {
    const yearCode = unit.mfgNumber.substring(0, 2);
    const monthCode = unit.mfgNumber.substring(2, 4);
    
    const yearVal = decodeLettersToNum(yearCode);
    const monthVal = decodeLettersToNum(monthCode);
    
    if (yearVal > 0 && monthVal > 0) {
      const year = 2000 + yearVal;
      const month = monthVal - 1;
      let day = 30;
      if (product && product.dateAdded) {
        const pDate = parseDateString(product.dateAdded);
        if (pDate.getFullYear() === year && pDate.getMonth() === month) {
          day = pDate.getDate();
        }
      }
      return new Date(year, month, day);
    }
  }

  // 5. Try product.dateAdded
  if (product && product.dateAdded) {
    return parseDateString(product.dateAdded);
  }

  // 6. Default fallback
  return new Date();
}

export function getUnitIndex(unit: SerializedUnit, date: Date = new Date()): number {
  // 1. Check dateAdded first if present to skip units from other months/years
  // For alphabetical serial numbers (ELCB/Online UPS), the serial/mfg number itself has the encoded year/month
  // which is checked strictly below. We skip dateAdded check to avoid mismatches (e.g. June 30 vs July 1).
  const isAlphabetical = 
    (unit.serialNumber && /^[A-Z]{6,}$/i.test(unit.serialNumber.trim())) ||
    (unit.mfgNumber && /^[A-Z]{6,}$/i.test(unit.mfgNumber.trim()));

  if (unit.dateAdded && !isAlphabetical) {
    const unitParts = unit.dateAdded.split('-');
    if (unitParts.length === 3) {
      let uYear = 0;
      let uMonth = 0;
      if (unitParts[0].length === 4) {
        // YYYY-MM-DD
        uYear = parseInt(unitParts[0], 10);
        uMonth = parseInt(unitParts[1], 10);
      } else {
        // DD-MM-YYYY
        uYear = parseInt(unitParts[2], 10);
        uMonth = parseInt(unitParts[1], 10);
      }
      
      const reqYear = date.getFullYear();
      const reqMonth = date.getMonth() + 1;
      
      if (uYear !== reqYear || uMonth !== reqMonth) {
        return 0; // Belongs to a different month
      }
    }
  }

  // 2. Check barcode if present to see if it belongs to a different month
  if (unit.id && unit.id.startsWith('890') && unit.id.length >= 12) {
    const yearShort = String(date.getFullYear() % 100).padStart(2, '0');
    const monthStr = String(date.getMonth() + 1).padStart(2, '0');
    
    const bcYear = unit.id.substring(3, 5);
    const bcMonth = unit.id.substring(5, 7);
    
    if (bcYear !== yearShort || bcMonth !== monthStr) {
      return 0; // Belongs to a different month
    }
  }

  // 3. Check mfgNumber if present to see if it belongs to a different month
  if (unit.mfgNumber) {
    const yearCode = encodeYear(date.getFullYear());
    const monthCode = encodeMonth(date.getMonth() + 1);
    const prefix = `${yearCode}${monthCode}`;
    
    if (!unit.mfgNumber.startsWith(prefix)) {
      return 0; // Belongs to a different month
    }
  }

  // 4. Check serialNumber if present to see if it belongs to a different month
  if (unit.serialNumber) {
    const trimmedSn = unit.serialNumber.trim();
    
    // Check if it's a standard M2K serial number (e.g. "M2K 26 JUNE 11")
    if (trimmedSn.startsWith('M2K')) {
      const parts = trimmedSn.split(' ');
      if (parts.length >= 4) {
        const yearShort = String(date.getFullYear() % 100).padStart(2, '0');
        const monthName = MONTH_NAMES[date.getMonth()];
        
        const snYear = parts[1];
        const snMonthName = parts[2].toUpperCase();
        
        if (snYear !== yearShort || snMonthName !== monthName) {
          return 0; // Belongs to a different month
        }
      }
    }

    // Check if it's a battery serial number (e.g. "2026/07 - 01")
    if (trimmedSn.match(/^\d{4}\/\d{2}\s*-\s*\d+$/)) {
      const parts = trimmedSn.split('-');
      const dateParts = parts[0].trim().split('/');
      const snYear = parseInt(dateParts[0], 10);
      const snMonth = parseInt(dateParts[1], 10);
      
      const reqYear = date.getFullYear();
      const reqMonth = date.getMonth() + 1;
      
      if (snYear !== reqYear || snMonth !== reqMonth) {
        return 0; // Belongs to a different month
      }
    }

    // Check if it's an alphabetical serial number (Online UPS / ELCB)
    if (/^[A-Z]{6,}$/i.test(trimmedSn)) {
      const yearCode = encodeYear(date.getFullYear());
      const monthCode = encodeMonth(date.getMonth() + 1);
      const prefix = `${yearCode}${monthCode}`;
      if (!trimmedSn.toUpperCase().startsWith(prefix)) {
        return 0; // Belongs to a different month
      }
    }
  }

  // If we passed all month checks, now extract the index!

  // 1. Try to extract from barcode
  if (unit.id && unit.id.startsWith('890') && unit.id.length >= 12) {
    const lastFour = unit.id.slice(-4);
    const idx = parseInt(lastFour, 10);
    if (!isNaN(idx)) {
      return idx;
    }
  }

  // 2. Try to decode from mfgNumber
  if (unit.mfgNumber) {
    const yearCode = encodeYear(date.getFullYear());
    const monthCode = encodeMonth(date.getMonth() + 1);
    const prefix = `${yearCode}${monthCode}`;
    if (unit.mfgNumber.startsWith(prefix)) {
      const suffix = unit.mfgNumber.slice(prefix.length);
      const decoded = decodeLettersToNum(suffix);
      if (decoded > 0) return decoded;
    }
  }

  // 3. Try to parse directly from serialNumber
  if (unit.serialNumber) {
    if (unit.serialNumber.includes('/') && unit.serialNumber.includes('-')) {
      const parts = unit.serialNumber.trim().split('-');
      if (parts.length > 1) {
        const lastPart = parts[parts.length - 1].trim();
        const parsedIdx = parseInt(lastPart, 10);
        if (!isNaN(parsedIdx)) {
          return parsedIdx;
        }
      }
    }
    // Check if it's an alphabetical serial number (Online UPS / ELCB)
    if (/^[A-Z]{6,}$/i.test(unit.serialNumber.trim())) {
      const yearCode = encodeYear(date.getFullYear());
      const monthCode = encodeMonth(date.getMonth() + 1);
      const prefix = `${yearCode}${monthCode}`;
      if (unit.serialNumber.trim().toUpperCase().startsWith(prefix)) {
        const suffix = unit.serialNumber.trim().toUpperCase().slice(prefix.length);
        const decoded = decodeLettersToNum(suffix);
        if (decoded > 0) return decoded;
      }
    }
    const parsed = parseInt(unit.serialNumber.trim(), 10);
    if (!isNaN(parsed) && String(parsed) === unit.serialNumber.trim()) {
      return parsed;
    }
    const parts = unit.serialNumber.trim().split(' ');
    if (parts.length > 0) {
      const lastPart = parts[parts.length - 1];
      const parsedLast = parseInt(lastPart, 10);
      if (!isNaN(parsedLast)) {
        return parsedLast;
      }
    }
  }

  return 0;
}

export function getNextMonthlyIndex(products: Product[], category?: string, date: Date = new Date()): number {
  if (!category) {
    let maxIndex = 0;
    for (const p of products) {
      if (p.isSerialized && p.serialNumbers) {
        for (const unit of p.serialNumbers) {
          const idx = getUnitIndex(unit, date);
          if (idx > maxIndex) {
            maxIndex = idx;
          }
        }
      }
    }
    return maxIndex + 1;
  }

  const reqLower = category.toLowerCase();
  const isReqBattery = reqLower.includes('battery') || reqLower.includes('tubular');
  const isReqELCB = reqLower.includes('elcb');
  const isReqLED = reqLower.includes('led');

  let maxIndex = 0;
  for (const p of products) {
    if (p.isSerialized && p.serialNumbers) {
      const pLower = (p.category || '').toLowerCase();
      const isPBattery = pLower.includes('battery') || pLower.includes('tubular');
      const isPELCB = pLower.includes('elcb');
      const isPLED = pLower.includes('led');

      let isSameGroup = false;
      if (isReqBattery && isPBattery) {
        isSameGroup = true;
      } else if (isReqELCB && isPELCB) {
        isSameGroup = true;
      } else if (isReqLED && isPLED) {
        isSameGroup = true;
      } else if (!isReqBattery && !isReqELCB && !isReqLED && !isPBattery && !isPELCB && !isPLED) {
        isSameGroup = true;
      }

      if (isSameGroup) {
        for (const unit of p.serialNumbers) {
          const idx = getUnitIndex(unit, date);
          if (idx > maxIndex) {
            maxIndex = idx;
          }
        }
      }
    }
  }

  return maxIndex + 1; // Start at 1 if none found, else maxIndex + 1
}
