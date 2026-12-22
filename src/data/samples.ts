import type { SampleSpecimen } from "../types/inspection";

export const SAMPLE_SPECIMENS: SampleSpecimen[] = [
  {
    id: "fresh-apple",
    title: "Gala Apple",
    expectedClass: "Fresh Apple",
    condition: "Fresh",
    imagePath: "/src/assets/images/sample_fresh_apple_1797951693873.jpg",
    description: "Glossy taut skin, intact stem, uniform crimson striation.",
  },
  {
    id: "rotten-apple",
    title: "Decaying Apple",
    expectedClass: "Rotten Apple",
    condition: "Rotten",
    imagePath: "/src/assets/images/sample_rotten_apple_1797951693987.jpg",
    description: "Sunken brown necrotic lesion with surface fungal growth.",
  },
  {
    id: "fresh-banana",
    title: "Banana Bunch",
    expectedClass: "Fresh Banana",
    condition: "Fresh",
    imagePath: "/src/assets/images/sample_fresh_banana_1797951692418.jpg",
    description: "Even yellow peel, firm green crown, minimal bruising.",
  },
  {
    id: "rotten-strawberry",
    title: "Moldy Strawberries",
    expectedClass: "Rotten Strawberry",
    condition: "Rotten",
    imagePath: "/src/assets/images/sample_rotten_strawberry_1797951695278.jpg",
    description: "Visible white-gray botrytis mold and collapsed dark tissue.",
  },
  {
    id: "fresh-tomato",
    title: "Vine Tomato",
    expectedClass: "Fresh Tomato",
    condition: "Fresh",
    imagePath: "/src/assets/images/sample_fresh_tomato_1797951693949.jpg",
    description: "Firm red pericarp with turgid green calyx leaves.",
  },
];
