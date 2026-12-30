/*
 * The one list of what each Landmark is (ADR-0009). A Country is a member or observer state of the
 * United Nations, and any other land with its own entry is a Territory. The shapes and the facts
 * take their identities from here, and `scripts/convert-borders.ts` says which lands are left out.
 */

export const CONTINENTS = [
  { id: 'africa', name: 'Africa' },
  { id: 'antarctica', name: 'Antarctica' },
  { id: 'asia', name: 'Asia' },
  { id: 'europe', name: 'Europe' },
  { id: 'north-america', name: 'North America' },
  { id: 'oceania', name: 'Oceania' },
  { id: 'south-america', name: 'South America' },
] as const satisfies readonly { id: string; name: string }[]

export type ContinentId = (typeof CONTINENTS)[number]['id']

/**
 * Says which Landmark is meant. It is a continent's name, or a land's code in ISO 3166, or a word for
 * the two that have none. It never changes, because shared links and saved scores hold it. It does not
 * say whether a land is a Country, because that can change.
 */
export type LandmarkId = string

interface Place {
  id: LandmarkId
  /** What it is usually called in British English. Where the United Nations' name is usual, it is that. */
  name: string
  /** As in the United Nations' M49 standard, with the Americas in two. */
  continent: ContinentId
  /** If a whole region of it, or a part of its mainland, is in another continent. */
  alsoIn?: ContinentId
}

export interface Country extends Place {
  kind: 'country'
}

/** How a Territory belongs to a Country. `src/text/en.ts` has the words for each. */
export type Tie = 'part' | 'selfGoverning' | 'territory' | 'region' | 'crown' | 'association'

/**
 * A Territory's status is disputed if it governs itself and is not a member of the United Nations, or
 * if a member claims all of it from another. `src/text/disputed.ts` has the words for each.
 */
export type Territory = Place & { kind: 'territory' } & (
    { of: LandmarkId; tie: Tie } | { of: null; tie: 'disputed' }
  )

export type Land = Country | Territory
export type Continent = { kind: 'continent'; id: ContinentId; name: string }
export type Landmark = Land | Continent

// prettier-ignore
export const LANDS: readonly Land[] = [
  { id: 'AF', name: 'Afghanistan', kind: 'country', continent: 'asia' },
  { id: 'AL', name: 'Albania', kind: 'country', continent: 'europe' },
  { id: 'DZ', name: 'Algeria', kind: 'country', continent: 'africa' },
  { id: 'AD', name: 'Andorra', kind: 'country', continent: 'europe' },
  { id: 'AO', name: 'Angola', kind: 'country', continent: 'africa' },
  { id: 'AG', name: 'Antigua and Barbuda', kind: 'country', continent: 'north-america' },
  { id: 'AR', name: 'Argentina', kind: 'country', continent: 'south-america' },
  { id: 'AM', name: 'Armenia', kind: 'country', continent: 'asia' },
  { id: 'AU', name: 'Australia', kind: 'country', continent: 'oceania' },
  { id: 'AT', name: 'Austria', kind: 'country', continent: 'europe' },
  { id: 'AZ', name: 'Azerbaijan', kind: 'country', continent: 'asia', alsoIn: 'europe' },
  { id: 'BS', name: 'The Bahamas', kind: 'country', continent: 'north-america' },
  { id: 'BH', name: 'Bahrain', kind: 'country', continent: 'asia' },
  { id: 'BD', name: 'Bangladesh', kind: 'country', continent: 'asia' },
  { id: 'BB', name: 'Barbados', kind: 'country', continent: 'north-america' },
  { id: 'BY', name: 'Belarus', kind: 'country', continent: 'europe' },
  { id: 'BE', name: 'Belgium', kind: 'country', continent: 'europe' },
  { id: 'BZ', name: 'Belize', kind: 'country', continent: 'north-america' },
  { id: 'BJ', name: 'Benin', kind: 'country', continent: 'africa' },
  { id: 'BT', name: 'Bhutan', kind: 'country', continent: 'asia' },
  { id: 'BO', name: 'Bolivia', kind: 'country', continent: 'south-america' },
  { id: 'BA', name: 'Bosnia and Herzegovina', kind: 'country', continent: 'europe' },
  { id: 'BW', name: 'Botswana', kind: 'country', continent: 'africa' },
  { id: 'BR', name: 'Brazil', kind: 'country', continent: 'south-america' },
  { id: 'BN', name: 'Brunei', kind: 'country', continent: 'asia' },
  { id: 'BG', name: 'Bulgaria', kind: 'country', continent: 'europe' },
  { id: 'BF', name: 'Burkina Faso', kind: 'country', continent: 'africa' },
  { id: 'BI', name: 'Burundi', kind: 'country', continent: 'africa' },
  { id: 'CV', name: 'Cabo Verde', kind: 'country', continent: 'africa' },
  { id: 'KH', name: 'Cambodia', kind: 'country', continent: 'asia' },
  { id: 'CM', name: 'Cameroon', kind: 'country', continent: 'africa' },
  { id: 'CA', name: 'Canada', kind: 'country', continent: 'north-america' },
  { id: 'CF', name: 'Central African Republic', kind: 'country', continent: 'africa' },
  { id: 'TD', name: 'Chad', kind: 'country', continent: 'africa' },
  { id: 'CL', name: 'Chile', kind: 'country', continent: 'south-america', alsoIn: 'oceania' },
  { id: 'CN', name: 'China', kind: 'country', continent: 'asia' },
  { id: 'CO', name: 'Colombia', kind: 'country', continent: 'south-america' },
  { id: 'KM', name: 'Comoros', kind: 'country', continent: 'africa' },
  { id: 'CR', name: 'Costa Rica', kind: 'country', continent: 'north-america' },
  { id: 'CI', name: 'Côte d’Ivoire', kind: 'country', continent: 'africa' },
  { id: 'HR', name: 'Croatia', kind: 'country', continent: 'europe' },
  { id: 'CU', name: 'Cuba', kind: 'country', continent: 'north-america' },
  { id: 'CY', name: 'Cyprus', kind: 'country', continent: 'asia' },
  { id: 'CZ', name: 'Czechia', kind: 'country', continent: 'europe' },
  { id: 'DK', name: 'Denmark', kind: 'country', continent: 'europe' },
  { id: 'DJ', name: 'Djibouti', kind: 'country', continent: 'africa' },
  { id: 'DM', name: 'Dominica', kind: 'country', continent: 'north-america' },
  { id: 'DO', name: 'Dominican Republic', kind: 'country', continent: 'north-america' },
  { id: 'CD', name: 'DR Congo', kind: 'country', continent: 'africa' },
  { id: 'EC', name: 'Ecuador', kind: 'country', continent: 'south-america' },
  { id: 'EG', name: 'Egypt', kind: 'country', continent: 'africa', alsoIn: 'asia' },
  { id: 'SV', name: 'El Salvador', kind: 'country', continent: 'north-america' },
  { id: 'GQ', name: 'Equatorial Guinea', kind: 'country', continent: 'africa' },
  { id: 'ER', name: 'Eritrea', kind: 'country', continent: 'africa' },
  { id: 'EE', name: 'Estonia', kind: 'country', continent: 'europe' },
  { id: 'SZ', name: 'Eswatini', kind: 'country', continent: 'africa' },
  { id: 'ET', name: 'Ethiopia', kind: 'country', continent: 'africa' },
  { id: 'FJ', name: 'Fiji', kind: 'country', continent: 'oceania' },
  { id: 'FI', name: 'Finland', kind: 'country', continent: 'europe' },
  { id: 'FR', name: 'France', kind: 'country', continent: 'europe' },
  { id: 'GA', name: 'Gabon', kind: 'country', continent: 'africa' },
  { id: 'GM', name: 'The Gambia', kind: 'country', continent: 'africa' },
  { id: 'GE', name: 'Georgia', kind: 'country', continent: 'asia', alsoIn: 'europe' },
  { id: 'DE', name: 'Germany', kind: 'country', continent: 'europe' },
  { id: 'GH', name: 'Ghana', kind: 'country', continent: 'africa' },
  { id: 'GR', name: 'Greece', kind: 'country', continent: 'europe' },
  { id: 'GD', name: 'Grenada', kind: 'country', continent: 'north-america' },
  { id: 'GT', name: 'Guatemala', kind: 'country', continent: 'north-america' },
  { id: 'GN', name: 'Guinea', kind: 'country', continent: 'africa' },
  { id: 'GW', name: 'Guinea-Bissau', kind: 'country', continent: 'africa' },
  { id: 'GY', name: 'Guyana', kind: 'country', continent: 'south-america' },
  { id: 'HT', name: 'Haiti', kind: 'country', continent: 'north-america' },
  { id: 'HN', name: 'Honduras', kind: 'country', continent: 'north-america' },
  { id: 'HU', name: 'Hungary', kind: 'country', continent: 'europe' },
  { id: 'IS', name: 'Iceland', kind: 'country', continent: 'europe' },
  { id: 'IN', name: 'India', kind: 'country', continent: 'asia' },
  { id: 'ID', name: 'Indonesia', kind: 'country', continent: 'asia', alsoIn: 'oceania' },
  { id: 'IR', name: 'Iran', kind: 'country', continent: 'asia' },
  { id: 'IQ', name: 'Iraq', kind: 'country', continent: 'asia' },
  { id: 'IE', name: 'Ireland', kind: 'country', continent: 'europe' },
  { id: 'IL', name: 'Israel', kind: 'country', continent: 'asia' },
  { id: 'IT', name: 'Italy', kind: 'country', continent: 'europe' },
  { id: 'JM', name: 'Jamaica', kind: 'country', continent: 'north-america' },
  { id: 'JP', name: 'Japan', kind: 'country', continent: 'asia' },
  { id: 'JO', name: 'Jordan', kind: 'country', continent: 'asia' },
  { id: 'KZ', name: 'Kazakhstan', kind: 'country', continent: 'asia', alsoIn: 'europe' },
  { id: 'KE', name: 'Kenya', kind: 'country', continent: 'africa' },
  { id: 'KI', name: 'Kiribati', kind: 'country', continent: 'oceania' },
  { id: 'KW', name: 'Kuwait', kind: 'country', continent: 'asia' },
  { id: 'KG', name: 'Kyrgyzstan', kind: 'country', continent: 'asia' },
  { id: 'LA', name: 'Laos', kind: 'country', continent: 'asia' },
  { id: 'LV', name: 'Latvia', kind: 'country', continent: 'europe' },
  { id: 'LB', name: 'Lebanon', kind: 'country', continent: 'asia' },
  { id: 'LS', name: 'Lesotho', kind: 'country', continent: 'africa' },
  { id: 'LR', name: 'Liberia', kind: 'country', continent: 'africa' },
  { id: 'LY', name: 'Libya', kind: 'country', continent: 'africa' },
  { id: 'LI', name: 'Liechtenstein', kind: 'country', continent: 'europe' },
  { id: 'LT', name: 'Lithuania', kind: 'country', continent: 'europe' },
  { id: 'LU', name: 'Luxembourg', kind: 'country', continent: 'europe' },
  { id: 'MG', name: 'Madagascar', kind: 'country', continent: 'africa' },
  { id: 'MW', name: 'Malawi', kind: 'country', continent: 'africa' },
  { id: 'MY', name: 'Malaysia', kind: 'country', continent: 'asia' },
  { id: 'MV', name: 'Maldives', kind: 'country', continent: 'asia' },
  { id: 'ML', name: 'Mali', kind: 'country', continent: 'africa' },
  { id: 'MT', name: 'Malta', kind: 'country', continent: 'europe' },
  { id: 'MH', name: 'Marshall Islands', kind: 'country', continent: 'oceania' },
  { id: 'MR', name: 'Mauritania', kind: 'country', continent: 'africa' },
  { id: 'MU', name: 'Mauritius', kind: 'country', continent: 'africa' },
  { id: 'MX', name: 'Mexico', kind: 'country', continent: 'north-america' },
  { id: 'FM', name: 'Micronesia', kind: 'country', continent: 'oceania' },
  { id: 'MD', name: 'Moldova', kind: 'country', continent: 'europe' },
  { id: 'MC', name: 'Monaco', kind: 'country', continent: 'europe' },
  { id: 'MN', name: 'Mongolia', kind: 'country', continent: 'asia' },
  { id: 'ME', name: 'Montenegro', kind: 'country', continent: 'europe' },
  { id: 'MA', name: 'Morocco', kind: 'country', continent: 'africa' },
  { id: 'MZ', name: 'Mozambique', kind: 'country', continent: 'africa' },
  { id: 'MM', name: 'Myanmar', kind: 'country', continent: 'asia' },
  { id: 'NA', name: 'Namibia', kind: 'country', continent: 'africa' },
  { id: 'NR', name: 'Naoero (Nauru)', kind: 'country', continent: 'oceania' },
  { id: 'NP', name: 'Nepal', kind: 'country', continent: 'asia' },
  { id: 'NL', name: 'Netherlands', kind: 'country', continent: 'europe' },
  { id: 'NZ', name: 'New Zealand', kind: 'country', continent: 'oceania' },
  { id: 'NI', name: 'Nicaragua', kind: 'country', continent: 'north-america' },
  { id: 'NE', name: 'Niger', kind: 'country', continent: 'africa' },
  { id: 'NG', name: 'Nigeria', kind: 'country', continent: 'africa' },
  { id: 'KP', name: 'North Korea', kind: 'country', continent: 'asia' },
  { id: 'MK', name: 'North Macedonia', kind: 'country', continent: 'europe' },
  { id: 'NO', name: 'Norway', kind: 'country', continent: 'europe' },
  { id: 'OM', name: 'Oman', kind: 'country', continent: 'asia' },
  { id: 'PK', name: 'Pakistan', kind: 'country', continent: 'asia' },
  { id: 'PW', name: 'Palau', kind: 'country', continent: 'oceania' },
  { id: 'PS', name: 'Palestine', kind: 'country', continent: 'asia' },
  { id: 'PA', name: 'Panama', kind: 'country', continent: 'north-america' },
  { id: 'PG', name: 'Papua New Guinea', kind: 'country', continent: 'oceania' },
  { id: 'PY', name: 'Paraguay', kind: 'country', continent: 'south-america' },
  { id: 'PE', name: 'Peru', kind: 'country', continent: 'south-america' },
  { id: 'PH', name: 'Philippines', kind: 'country', continent: 'asia' },
  { id: 'PL', name: 'Poland', kind: 'country', continent: 'europe' },
  { id: 'PT', name: 'Portugal', kind: 'country', continent: 'europe' },
  { id: 'QA', name: 'Qatar', kind: 'country', continent: 'asia' },
  { id: 'CG', name: 'Republic of the Congo', kind: 'country', continent: 'africa' },
  { id: 'RO', name: 'Romania', kind: 'country', continent: 'europe' },
  { id: 'RU', name: 'Russia', kind: 'country', continent: 'europe', alsoIn: 'asia' },
  { id: 'RW', name: 'Rwanda', kind: 'country', continent: 'africa' },
  { id: 'KN', name: 'Saint Kitts and Nevis', kind: 'country', continent: 'north-america' },
  { id: 'LC', name: 'Saint Lucia', kind: 'country', continent: 'north-america' },
  { id: 'VC', name: 'Saint Vincent and the Grenadines', kind: 'country', continent: 'north-america' },
  { id: 'WS', name: 'Samoa', kind: 'country', continent: 'oceania' },
  { id: 'SM', name: 'San Marino', kind: 'country', continent: 'europe' },
  { id: 'ST', name: 'São Tomé and Príncipe', kind: 'country', continent: 'africa' },
  { id: 'SA', name: 'Saudi Arabia', kind: 'country', continent: 'asia' },
  { id: 'SN', name: 'Senegal', kind: 'country', continent: 'africa' },
  { id: 'RS', name: 'Serbia', kind: 'country', continent: 'europe' },
  { id: 'SC', name: 'Seychelles', kind: 'country', continent: 'africa' },
  { id: 'SL', name: 'Sierra Leone', kind: 'country', continent: 'africa' },
  { id: 'SG', name: 'Singapore', kind: 'country', continent: 'asia' },
  { id: 'SK', name: 'Slovakia', kind: 'country', continent: 'europe' },
  { id: 'SI', name: 'Slovenia', kind: 'country', continent: 'europe' },
  { id: 'SB', name: 'Solomon Islands', kind: 'country', continent: 'oceania' },
  { id: 'SO', name: 'Somalia', kind: 'country', continent: 'africa' },
  { id: 'ZA', name: 'South Africa', kind: 'country', continent: 'africa' },
  { id: 'KR', name: 'South Korea', kind: 'country', continent: 'asia' },
  { id: 'SS', name: 'South Sudan', kind: 'country', continent: 'africa' },
  { id: 'ES', name: 'Spain', kind: 'country', continent: 'europe', alsoIn: 'africa' },
  { id: 'LK', name: 'Sri Lanka', kind: 'country', continent: 'asia' },
  { id: 'SD', name: 'Sudan', kind: 'country', continent: 'africa' },
  { id: 'SR', name: 'Suriname', kind: 'country', continent: 'south-america' },
  { id: 'SE', name: 'Sweden', kind: 'country', continent: 'europe' },
  { id: 'CH', name: 'Switzerland', kind: 'country', continent: 'europe' },
  { id: 'SY', name: 'Syria', kind: 'country', continent: 'asia' },
  { id: 'TJ', name: 'Tajikistan', kind: 'country', continent: 'asia' },
  { id: 'TZ', name: 'Tanzania', kind: 'country', continent: 'africa' },
  { id: 'TH', name: 'Thailand', kind: 'country', continent: 'asia' },
  { id: 'TL', name: 'Timor-Leste', kind: 'country', continent: 'asia' },
  { id: 'TG', name: 'Togo', kind: 'country', continent: 'africa' },
  { id: 'TO', name: 'Tonga', kind: 'country', continent: 'oceania' },
  { id: 'TT', name: 'Trinidad and Tobago', kind: 'country', continent: 'north-america' },
  { id: 'TN', name: 'Tunisia', kind: 'country', continent: 'africa' },
  { id: 'TR', name: 'Türkiye', kind: 'country', continent: 'asia', alsoIn: 'europe' },
  { id: 'TM', name: 'Turkmenistan', kind: 'country', continent: 'asia' },
  { id: 'TV', name: 'Tuvalu', kind: 'country', continent: 'oceania' },
  { id: 'UG', name: 'Uganda', kind: 'country', continent: 'africa' },
  { id: 'UA', name: 'Ukraine', kind: 'country', continent: 'europe' },
  { id: 'AE', name: 'United Arab Emirates', kind: 'country', continent: 'asia' },
  { id: 'GB', name: 'United Kingdom', kind: 'country', continent: 'europe' },
  { id: 'US', name: 'United States', kind: 'country', continent: 'north-america', alsoIn: 'oceania' },
  { id: 'UY', name: 'Uruguay', kind: 'country', continent: 'south-america' },
  { id: 'UZ', name: 'Uzbekistan', kind: 'country', continent: 'asia' },
  { id: 'VU', name: 'Vanuatu', kind: 'country', continent: 'oceania' },
  { id: 'VA', name: 'Vatican City', kind: 'country', continent: 'europe' },
  { id: 'VE', name: 'Venezuela', kind: 'country', continent: 'south-america' },
  { id: 'VN', name: 'Vietnam', kind: 'country', continent: 'asia' },
  { id: 'YE', name: 'Yemen', kind: 'country', continent: 'asia', alsoIn: 'africa' },
  { id: 'ZM', name: 'Zambia', kind: 'country', continent: 'africa' },
  { id: 'ZW', name: 'Zimbabwe', kind: 'country', continent: 'africa' },
  { id: 'AX', name: 'Åland', kind: 'territory', continent: 'europe', of: 'FI', tie: 'selfGoverning' },
  { id: 'AS', name: 'American Samoa', kind: 'territory', continent: 'oceania', of: 'US', tie: 'territory' },
  { id: 'AI', name: 'Anguilla', kind: 'territory', continent: 'north-america', of: 'GB', tie: 'territory' },
  { id: 'AW', name: 'Aruba', kind: 'territory', continent: 'north-america', of: 'NL', tie: 'selfGoverning' },
  { id: 'BM', name: 'Bermuda', kind: 'territory', continent: 'north-america', of: 'GB', tie: 'territory' },
  { id: 'IO', name: 'British Indian Ocean Territory', kind: 'territory', continent: 'africa', of: null, tie: 'disputed' },
  { id: 'VG', name: 'British Virgin Islands', kind: 'territory', continent: 'north-america', of: 'GB', tie: 'territory' },
  { id: 'BQ', name: 'Caribbean Netherlands', kind: 'territory', continent: 'north-america', of: 'NL', tie: 'part' },
  { id: 'KY', name: 'Cayman Islands', kind: 'territory', continent: 'north-america', of: 'GB', tie: 'territory' },
  { id: 'CX', name: 'Christmas Island', kind: 'territory', continent: 'oceania', of: 'AU', tie: 'territory' },
  { id: 'CC', name: 'Cocos (Keeling) Islands', kind: 'territory', continent: 'oceania', of: 'AU', tie: 'territory' },
  { id: 'CK', name: 'Cook Islands', kind: 'territory', continent: 'oceania', of: 'NZ', tie: 'association' },
  { id: 'CW', name: 'Curaçao', kind: 'territory', continent: 'north-america', of: 'NL', tie: 'selfGoverning' },
  { id: 'FK', name: 'Falkland Islands', kind: 'territory', continent: 'south-america', of: null, tie: 'disputed' },
  { id: 'FO', name: 'Faroe Islands', kind: 'territory', continent: 'europe', of: 'DK', tie: 'selfGoverning' },
  { id: 'GF', name: 'French Guiana', kind: 'territory', continent: 'south-america', of: 'FR', tie: 'part' },
  { id: 'PF', name: 'French Polynesia', kind: 'territory', continent: 'oceania', of: 'FR', tie: 'territory' },
  { id: 'TF', name: 'French Southern Territories', kind: 'territory', continent: 'africa', of: 'FR', tie: 'territory' },
  { id: 'GL', name: 'Greenland', kind: 'territory', continent: 'north-america', of: 'DK', tie: 'selfGoverning' },
  { id: 'GP', name: 'Guadeloupe', kind: 'territory', continent: 'north-america', of: 'FR', tie: 'part' },
  { id: 'GU', name: 'Guam', kind: 'territory', continent: 'oceania', of: 'US', tie: 'territory' },
  { id: 'GG', name: 'Guernsey', kind: 'territory', continent: 'europe', of: 'GB', tie: 'crown' },
  { id: 'HM', name: 'Heard Island and McDonald Islands', kind: 'territory', continent: 'oceania', of: 'AU', tie: 'territory' },
  { id: 'HK', name: 'Hong Kong', kind: 'territory', continent: 'asia', of: 'CN', tie: 'region' },
  { id: 'IM', name: 'Isle of Man', kind: 'territory', continent: 'europe', of: 'GB', tie: 'crown' },
  { id: 'JE', name: 'Jersey', kind: 'territory', continent: 'europe', of: 'GB', tie: 'crown' },
  { id: 'XK', name: 'Kosovo', kind: 'territory', continent: 'europe', of: null, tie: 'disputed' },
  { id: 'MO', name: 'Macao', kind: 'territory', continent: 'asia', of: 'CN', tie: 'region' },
  { id: 'MQ', name: 'Martinique', kind: 'territory', continent: 'north-america', of: 'FR', tie: 'part' },
  { id: 'YT', name: 'Mayotte', kind: 'territory', continent: 'africa', of: null, tie: 'disputed' },
  { id: 'MS', name: 'Montserrat', kind: 'territory', continent: 'north-america', of: 'GB', tie: 'territory' },
  { id: 'NC', name: 'New Caledonia', kind: 'territory', continent: 'oceania', of: 'FR', tie: 'territory' },
  { id: 'NU', name: 'Niue', kind: 'territory', continent: 'oceania', of: 'NZ', tie: 'association' },
  { id: 'NF', name: 'Norfolk Island', kind: 'territory', continent: 'oceania', of: 'AU', tie: 'territory' },
  { id: 'northern-cyprus', name: 'Northern Cyprus', kind: 'territory', continent: 'asia', of: null, tie: 'disputed' },
  { id: 'MP', name: 'Northern Mariana Islands', kind: 'territory', continent: 'oceania', of: 'US', tie: 'territory' },
  { id: 'PN', name: 'Pitcairn Islands', kind: 'territory', continent: 'oceania', of: 'GB', tie: 'territory' },
  { id: 'PR', name: 'Puerto Rico', kind: 'territory', continent: 'north-america', of: 'US', tie: 'territory' },
  { id: 'RE', name: 'Réunion', kind: 'territory', continent: 'africa', of: 'FR', tie: 'part' },
  { id: 'BL', name: 'Saint Barthélemy', kind: 'territory', continent: 'north-america', of: 'FR', tie: 'territory' },
  { id: 'SH', name: 'Saint Helena, Ascension and Tristan da Cunha', kind: 'territory', continent: 'africa', of: 'GB', tie: 'territory' },
  { id: 'MF', name: 'Saint Martin', kind: 'territory', continent: 'north-america', of: 'FR', tie: 'territory' },
  { id: 'PM', name: 'Saint Pierre and Miquelon', kind: 'territory', continent: 'north-america', of: 'FR', tie: 'territory' },
  { id: 'SX', name: 'Sint Maarten', kind: 'territory', continent: 'north-america', of: 'NL', tie: 'selfGoverning' },
  { id: 'somaliland', name: 'Somaliland', kind: 'territory', continent: 'africa', of: null, tie: 'disputed' },
  { id: 'GS', name: 'South Georgia and the South Sandwich Islands', kind: 'territory', continent: 'south-america', of: null, tie: 'disputed' },
  { id: 'SJ', name: 'Svalbard and Jan Mayen', kind: 'territory', continent: 'europe', of: 'NO', tie: 'part' },
  { id: 'TW', name: 'Taiwan', kind: 'territory', continent: 'asia', of: null, tie: 'disputed' },
  { id: 'TK', name: 'Tokelau', kind: 'territory', continent: 'oceania', of: 'NZ', tie: 'territory' },
  { id: 'TC', name: 'Turks and Caicos Islands', kind: 'territory', continent: 'north-america', of: 'GB', tie: 'territory' },
  { id: 'VI', name: 'United States Virgin Islands', kind: 'territory', continent: 'north-america', of: 'US', tie: 'territory' },
  { id: 'WF', name: 'Wallis and Futuna', kind: 'territory', continent: 'oceania', of: 'FR', tie: 'territory' },
  { id: 'EH', name: 'Western Sahara', kind: 'territory', continent: 'africa', of: null, tie: 'disputed' },
]

export const COUNTRIES = LANDS.filter((land): land is Country => land.kind === 'country')

const ALL = new Map<LandmarkId, Landmark>(
  [...CONTINENTS.map((one) => ({ ...one, kind: 'continent' as const })), ...LANDS].map((one) => [
    one.id,
    one,
  ]),
)

export const findLandmark = (id: LandmarkId): Landmark | null => ALL.get(id) ?? null

export const isContinent = (id: LandmarkId): id is ContinentId => ALL.get(id)?.kind === 'continent'

/** The continent that a Landmark is in, or is. */
export function continentOf(id: LandmarkId): ContinentId | null {
  const landmark = findLandmark(id)
  if (!landmark) return null
  return landmark.kind === 'continent' ? landmark.id : landmark.continent
}
