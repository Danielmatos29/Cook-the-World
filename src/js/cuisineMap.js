export const cuisineMap = Object.freeze({
  American: "US",
  Argentine: "AR",
  Australian: "AU",
  British: "GB",
  Canadian: "CA",
  Chinese: "CN",
  Croatian: "HR",
  Dutch: "NL",
  Egyptian: "EG",
  Filipino: "PH",
  French: "FR",
  Greek: "GR",
  Indian: "IN",
  Irish: "IE",
  Italian: "IT",
  Jamaican: "JM",
  Japanese: "JP",
  Kenyan: "KE",
  Malaysian: "MY",
  Mexican: "MX",
  Moroccan: "MA",
  Polish: "PL",
  Portuguese: "PT",
  Russian: "RU",
  Spanish: "ES",
  Thai: "TH",
  Tunisian: "TN",
  Turkish: "TR",
  Ukrainian: "UA",
  Vietnamese: "VN",
});

export function getCountryCodeForCuisine(area) {
  if (typeof area !== "string") {
    return "Unknown";
  }

  const normalizedArea = Object.keys(cuisineMap).find(
    (cuisine) => cuisine.toLowerCase() === area.trim().toLowerCase(),
  );

  return normalizedArea ? cuisineMap[normalizedArea] : "Unknown";
}
