import { Router } from 'express'
import { getPlans } from '../controllers/plansController.js'
import { getPoses } from '../controllers/posesController.js'
import { verifyCertificateByCode } from '../controllers/publicCertificatesController.js'
import { getSessions } from '../controllers/sessionsController.js'
import { searchAll } from '../controllers/searchController.js'
import { optionalSupabaseUser } from '../middleware/auth.js'
import { authenticateSupabaseUser } from '../middleware/auth.js'
import { getSessionDetail } from '../controllers/sessionsController.js'

const router = Router()
router.get('/plans', getPlans)
router.get('/poses', getPoses)
router.get('/certificates/verify/:code', (req, res) => verifyCertificateByCode(req, res))
router.get('/sessions', optionalSupabaseUser, getSessions)
router.get('/sessions/:id', authenticateSupabaseUser, (req, res) => getSessionDetail(req, res))
router.get('/search', searchAll)

export default router
