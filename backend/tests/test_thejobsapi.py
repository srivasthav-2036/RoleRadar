import unittest
from unittest.mock import patch

import requests

from backend.job_fetcher.providers.thejobsapi import _normalize_job, fetch_sample


JOB = {"id": 42, "title": "Engineer", "organization": "Example", "url": "https://example.org/job"}


class SampleTests(unittest.TestCase):
    @patch("backend.job_fetcher.providers.thejobsapi.requests.get")
    def test_filtered_page_needs_no_key(self, get):
        get.return_value.json.return_value = {
            "sample": {"size": 500, "matched": 2}, "next_cursor": "next", "jobs": [JOB]
        }
        page = fetch_sample("Engineer", 1, "previous")
        get.assert_called_once_with(
            "https://api.thejobsapi.com/v1/demo/jobs",
            params={"title": "Engineer", "limit": 1, "cursor": "previous"}, timeout=20,
        )
        self.assertEqual(page["sample"]["matched"], 2)
        self.assertEqual(page["next_cursor"], "next")
        self.assertEqual(page["jobs"][0]["apply_url"], JOB["url"])

    def test_provider_fields(self):
        job = _normalize_job(dict(
            JOB, posted_at="2026-12-02T23:00:00-05:00", locations=[{"label": "Austin, TX"}],
            salary={"period": "YEAR", "min": 80000, "currency": "USD"},
        ))
        self.assertEqual(job["id"], "thejobsapi_42")
        self.assertEqual(job["posted_at"], "03122026")
        self.assertEqual(job["location"], "Austin, TX")
        self.assertEqual(job["salary_min"], 80000)
        self.assertIsNone(job["salary_max"])

    def test_annual_ceiling_has_no_zero_floor(self):
        salary = {"period": "YEAR", "currency": "USD", "min": 0, "max": 90000}
        job = _normalize_job(dict(JOB, salary=salary))
        self.assertIsNone(job["salary_min"])
        self.assertEqual(job["salary_max"], 90000)

    def test_weekly_pay_is_not_an_annual_range(self):
        job = _normalize_job(dict(JOB, salary={"period": "WEEK", "min": 1200}))
        self.assertIsNone(job["salary_min"])
        self.assertIsNone(job["posted_at"])

    @patch("backend.job_fetcher.providers.thejobsapi.requests.get")
    def test_http_error_is_not_an_empty_page(self, get):
        get.return_value.raise_for_status.side_effect = requests.HTTPError()
        with self.assertRaises(requests.HTTPError):
            fetch_sample()
