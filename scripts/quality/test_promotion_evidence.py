import unittest
from check_promotion_evidence import quality_run_sources, quality_run_candidates

class EvidenceTests(unittest.TestCase):
    def test_unified_first(self):
        self.assertEqual(quality_run_sources()[0], 'develop-frontend-preview.yml')
    def test_only_completed_successful_runs(self):
        runs={'workflow_runs':[{'status':'completed','conclusion':'success','head_sha':'abc'}, {'status':'in_progress','conclusion':None,'head_sha':'def'}, {'status':'completed','conclusion':'failure','head_sha':'ghi'}]}
        self.assertEqual(len(quality_run_candidates(runs)),1)

if __name__=='__main__': unittest.main()
