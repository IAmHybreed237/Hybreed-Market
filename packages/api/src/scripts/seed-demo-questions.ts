// @ts-nocheck
import { ExecArgs } from "@medusajs/framework/types"
import { PRODUCT_QA_MODULE } from "../modules/product-qa/service"

const PRODUCT_ID = "prod_01M7DX9X8F7KEM28AFJX3CGX1H"
const SELLER_ID = "sel_01M6SFFF0CNM2HBKWRK4VG472D"

const DEMO: {
  author: string
  body: string
  answer?: string
  ageDays: number
}[] = [
  {
    author: "Manka'a B.",
    body: "Is this wig glueless? I don't want to use any adhesive on my edges.",
    answer:
      "Yes dear, it's completely glueless. It comes with adjustable straps and an elastic band so it sits flat without any glue. You can wear it straight out of the box.",
    ageDays: 2,
  },
  {
    author: "Ngum F.",
    body: "Quelle est la densité de cette perruque? Elle a l'air très fournie sur les photos.",
    answer:
      "C'est une densité de 180% — très fournie comme sur les photos. Les boucles gardent leur volume même après le lavage.",
    ageDays: 4,
  },
  {
    author: "Clarisse E.",
    body: "Can I bleach or dye this hair? It's a hair blend so I'm not sure it will take colour well.",
    answer:
      "You can dye it to darker colours without problems. For bleaching I don't recommend it — the blend fibre doesn't lift like 100% human hair. If you want a lighter colour, message me and I'll suggest another unit.",
    ageDays: 6,
  },
  {
    author: "Takwi L.",
    body: "How long is the wig? The title says body wave but doesn't mention the length.",
    answer:
      "It's 22 inches. When the body wave is stretched it reaches about 24 inches.",
    ageDays: 9,
  },
  {
    author: "Sandrine M.",
    body: "Do you deliver to Bamenda? And how many days does it take?",
    ageDays: 0.3,
  },
]

export default async function seedDemoQuestions({ container }: ExecArgs) {
  const qa = container.resolve(PRODUCT_QA_MODULE)

  // clear previous demo runs so reseeding stays idempotent
  const existing = await qa.listProductQuestions({ product_id: PRODUCT_ID })
  for (const q of existing ?? []) {
    await qa.deleteProductQuestions(q.id)
  }

  for (const d of DEMO) {
    const created = await qa.ask({
      productId: PRODUCT_ID,
      sellerId: SELLER_ID,
      authorName: d.author,
      body: d.body,
    })
    const askedAt = new Date(Date.now() - d.ageDays * 86400000)
    await qa.updateProductQuestions({
      id: created.id,
      created_at: askedAt,
      ...(d.answer
        ? {
            answer: d.answer,
            answered_by: "seller",
            status: "answered",
            answered_at: new Date(askedAt.getTime() + 3600000 * 5),
          }
        : {}),
    })
  }
  console.log(`Seeded ${DEMO.length} questions on ${PRODUCT_ID}`)
}
