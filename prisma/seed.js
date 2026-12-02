import 'dotenv/config'
import prisma from '../server/src/config/prisma.js'

export const DEFAULT_CERTIFICATE_LAYOUT = {
  pageSize: { width: 842, height: 595 },
  margins: { top: 40, right: 44, bottom: 40, left: 44 },
  colors: {
    background: '#FAF6EF',
    primary: '#48684B',
    sageTint: '#DCE9D8',
    gold: '#B8923A',
    text: '#26362B',
    muted: '#5D6E62',
  },
  fonts: {
    titleSize: 30,
    holderNameSize: 34,
    bodySize: 13.5,
  },
  showWatermark: true,
  showSeal: true,
}

export const DEFAULT_MILESTONES = [
  {
    key: 'classes_1',
    name: '1-Class First Step',
    description: 'Completed your very first live guided yoga class at ZenFlow.',
    type: 'CLASS_COUNT',
    threshold: 1,
    certificateTitle: 'Certificate of Completion',
    bodyTemplate:
      'has successfully completed their first live yoga class ({count} session completed) and begun a mindful practice journey at ZenFlow.',
    isActive: true,
    sortOrder: 0,
  },
  {
    key: 'classes_10',
    name: '10-Class Foundation',
    description: 'Completed 10 live guided yoga classes with consistent attendance.',
    type: 'CLASS_COUNT',
    threshold: 10,
    certificateTitle: 'Certificate of Completion',
    bodyTemplate:
      'has successfully completed {count} live yoga classes and {hours} hours of mindful practice at ZenFlow.',
    isActive: true,
    sortOrder: 1,
  },
  {
    key: 'classes_30',
    name: '30-Class Practitioner',
    description: 'Completed 30 live yoga classes across studio disciplines.',
    type: 'CLASS_COUNT',
    threshold: 30,
    certificateTitle: 'Certificate of Completion',
    bodyTemplate:
      'has demonstrated dedicated studio practice by completing {count} live yoga classes ({hours} hours) at ZenFlow.',
    isActive: true,
    sortOrder: 2,
  },
  {
    key: 'classes_100',
    name: '100-Class Dedicated',
    description: 'Reached the 100-class century milestone in live guided sessions.',
    type: 'CLASS_COUNT',
    threshold: 100,
    certificateTitle: 'Certificate of Completion',
    bodyTemplate:
      'has achieved the 100-Class Dedicated milestone, completing {count} live yoga classes and {hours} hours of practice at ZenFlow.',
    isActive: true,
    sortOrder: 3,
  },
  {
    key: 'hours_100',
    name: '100 Hours of Practice',
    description: 'Accumulated 100 recorded hours of live mat and mindfulness practice.',
    type: 'TOTAL_HOURS',
    threshold: 100,
    certificateTitle: 'Certificate of Completion',
    bodyTemplate:
      'has completed {hours} cumulative hours across {count} live yoga and mindfulness sessions at ZenFlow.',
    isActive: true,
    sortOrder: 4,
  },
  {
    key: 'streak_30',
    name: '30-Day Streak',
    description: 'Sustained a 30-day yoga attendance streak.',
    type: 'STREAK_DAYS',
    threshold: 30,
    certificateTitle: 'Certificate of Completion',
    bodyTemplate:
      'has maintained a {streak}-day mindful practice streak across {count} sessions ({hours} hours) at ZenFlow.',
    isActive: true,
    sortOrder: 5,
  },
]

export async function seedCertificates(database = prisma) {
  let defaultTemplate = await database.certificateTemplate.findFirst({
    where: { isDefault: true },
    orderBy: { createdAt: 'asc' },
  })

  if (!defaultTemplate) {
    defaultTemplate = await database.certificateTemplate.create({
      data: {
        name: 'ZenFlow Classic Ivory',
        version: 1,
        layout: DEFAULT_CERTIFICATE_LAYOUT,
        signerName: 'Meera Kapoor',
        signerTitle: 'Head of Practice, ZenFlow',
        issuerName: 'ZenFlow Yoga',
        isDefault: true,
        isActive: true,
      },
    })
  }

  for (const milestone of DEFAULT_MILESTONES) {
    await database.milestone.upsert({
      where: { key: milestone.key },
      update: {
        name: milestone.name,
        description: milestone.description,
        type: milestone.type,
        threshold: milestone.threshold,
        certificateTitle: milestone.certificateTitle,
        bodyTemplate: milestone.bodyTemplate,
        isActive: milestone.isActive,
        sortOrder: milestone.sortOrder,
        templateId: defaultTemplate.id,
      },
      create: {
        ...milestone,
        templateId: defaultTemplate.id,
      },
    })
  }

  return { defaultTemplateId: defaultTemplate.id, milestonesCount: DEFAULT_MILESTONES.length }
}

const isMain = process.argv[1]?.endsWith('seed.js')
if (isMain) {
  seedCertificates()
    .then(async (summary) => {
      console.log('Seeded certificates baseline:', summary)
      await prisma.$disconnect()
    })
    .catch(async (error) => {
      console.error('Seed failed:', error)
      await prisma.$disconnect()
      process.exitCode = 1
    })
}
