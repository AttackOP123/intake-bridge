/**
 * Precompiled multilingual red-flag rule table across English, Hindi, Marathi, and Hinglish.
 * Kept separate from scanning logic so patterns remain declarative and inspectable.
 * @module domain/rules-data
 */

/**
 * @typedef {Object} RuleSpec
 * @property {string} id
 * @property {import("./types.js").IncidentType} incidentType
 * @property {import("./types.js").TriageLevel} floor
 * @property {string} reason
 * @property {RegExp} pattern
 * @property {"breathing_no" | "conscious_no" | "bleeding_yes" | "none"} [signal]
 */

/** @type {readonly RuleSpec[]} */
export const RED_FLAG_RULES = Object.freeze([
  {
    id: "rule_not_breathing",
    incidentType: "not_breathing",
    floor: "critical",
    reason: "Keywords indicate the person may not be breathing.",
    pattern:
      /\b(not breathing|stopped breathing|no breathing|cannot breathe|can't breathe|saans nahi|sans nahi|shwas gheta yet nahi|shwas band)\b|सांस नहीं|साँस नहीं|श्वास घेत नाही|श्वास बंद/iu,
    signal: "breathing_no",
  },
  {
    id: "rule_unresponsive",
    incidentType: "unresponsive",
    floor: "critical",
    reason: "Keywords indicate the person may be unresponsive or unconscious.",
    pattern:
      /\b(unconscious|unresponsive|not waking|passed out|collapsed|fainted|behosh|hosh nahi|beshuddha)\b|बेहोश|होश नहीं|बेशुद्ध/iu,
    signal: "conscious_no",
  },
  {
    id: "rule_severe_bleeding",
    incidentType: "severe_bleeding",
    floor: "critical",
    reason: "Keywords indicate heavy or severe bleeding.",
    pattern:
      /\b(severe bleeding|heavy bleeding|bleeding heavily|gushing blood|lot of blood|bohot khoon|bahut khoon|khoon beh|khup rakta|rakta yet)\b|बहुत खून|खून बह|खूप रक्त|रक्त येत/iu,
    signal: "bleeding_yes",
  },
  {
    id: "rule_chest_pain",
    incidentType: "chest_pain",
    floor: "critical",
    reason: "Keywords indicate chest pain or suspected cardiac emergency.",
    pattern:
      /\b(chest pain|chest tightness|heart attack|seene mein dard|chhati mein dard|chhatit dukhat)\b|सीने में दर्द|छातीत दुखत/iu,
  },
  {
    id: "rule_stroke",
    incidentType: "stroke",
    floor: "critical",
    reason: "Keywords indicate possible stroke warning signs.",
    pattern:
      /\b(face drooping|slurred speech|one arm weak|stroke|lakwa|bolta yet nahi)\b|लकवा|तोंड वाकडे/iu,
  },
  {
    id: "rule_choking",
    incidentType: "choking",
    floor: "critical",
    reason: "Keywords indicate airway obstruction or choking.",
    pattern: /\b(choking|choked|stuck in throat|gale mein|ghasat adakle)\b|गले में अटक|श्वास अडकला/iu,
  },
  {
    id: "rule_drowning",
    incidentType: "drowning",
    floor: "critical",
    reason: "Keywords indicate drowning or water submersion.",
    pattern: /\b(drowning|drowned|submerged|underwater|doob raha|budala)\b|डूब रहा|पाण्यात बुड/iu,
  },
  {
    id: "rule_seizure",
    incidentType: "seizure",
    floor: "critical",
    reason: "Keywords indicate a seizure or active convulsions.",
    pattern: /\b(seizure|convulsion|convulsions|fitting|daura|mirgi|zhatke)\b|दौरा|झटके|आकडी/iu,
  },
  {
    id: "rule_poisoning",
    incidentType: "poisoning",
    floor: "critical",
    reason: "Keywords indicate poisoning or toxic ingestion.",
    pattern:
      /\b(poison|poisoning|pesticide|swallowed chemical|bleach|overdose|zahar|zeher|vish)\b|जहर|विष/iu,
  },
  {
    id: "rule_electric_shock",
    incidentType: "electric_shock",
    floor: "critical",
    reason: "Keywords indicate electric shock or live wire contact.",
    pattern:
      /\b(electric shock|electrocuted|live wire|current laga|bijli ka jhatka|shock lagla)\b|करंट लगा|विजेचा धक्का/iu,
  },
  {
    id: "rule_fire",
    incidentType: "fire",
    floor: "critical",
    reason: "Keywords indicate active fire, smoke, or gas leak hazard.",
    pattern:
      /\b(gas fire|burning building|on fire|smoke inhalation|gas leak|aag lagi|aag lagli)\b|आग लगी|आग लागली/iu,
  },
  {
    id: "rule_burns",
    incidentType: "burns",
    floor: "urgent",
    reason: "Keywords indicate burn or scald injuries.",
    pattern: /\b(burn|burns|burned|scalded|jal gaya|aag se jala|bhajle)\b|जल गया|भाजले/iu,
  },
  {
    id: "rule_snakebite",
    incidentType: "snakebite",
    floor: "urgent",
    reason: "Keywords indicate a snakebite requiring urgent hospital care.",
    pattern:
      /\b(snakebite|snake bite|bitten by a snake|snake bit|saap ne kata|saap chavla)\b|सांप ने काटा|साप चावला/iu,
  },
  {
    id: "rule_road_accident",
    incidentType: "road_accident",
    floor: "urgent",
    reason: "Keywords indicate a road traffic crash or collision.",
    pattern:
      /\b(road accident|car crash|bike crash|vehicle collision|scooter crash|accident|apghat)\b|एक्सीडेंट|दुर्घटना|अपघात/iu,
  },
  {
    id: "rule_heatstroke",
    incidentType: "heatstroke",
    floor: "urgent",
    reason: "Keywords indicate possible heatstroke or severe heat illness.",
    pattern: /\b(heatstroke|heat stroke|sunstroke|loo lag|ushmaghat)\b|लू लग|उष्माघात/iu,
  },
  {
    id: "rule_fracture",
    incidentType: "fracture",
    floor: "urgent",
    reason: "Keywords indicate a suspected bone fracture or deformity.",
    pattern: /\b(fracture|broken bone|deformed limb|haddi toot|had modle)\b|हड्डी टूट|हाड मोडले/iu,
  },
  {
    id: "rule_floodwater",
    incidentType: "floodwater",
    floor: "urgent",
    reason: "Keywords indicate floodwater entrapment or rising water hazard.",
    pattern: /\b(flood|floodwater|rising water|trapped in water|baadh)\b|बाढ़|पूर/iu,
  },
  {
    id: "rule_minor_injury",
    incidentType: "minor_injury",
    floor: "non_urgent",
    reason: "Keywords indicate a minor cut or scrape without red-flag symptoms.",
    pattern:
      /\b(paper cut|small cut|minor cut|minor scratch|tiny scrape|small bruise|mamuli chot)\b|छोटी खरोंच/iu,
  },
]);
