def pytest_addoption(parser):
    parser.addoption(
        "--target",
        choices=["solution", "starter", "attempt"],
        default="solution",
        help="Which file to test in each problem folder (default: solution).",
    )
