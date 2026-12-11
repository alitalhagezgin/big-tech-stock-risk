PY ?= python
.PHONY: install data fetch export test notebook web dev

install:            ## install Python and web dependencies
	$(PY) -m pip install -r requirements.txt
	cd web && npm ci

data: fetch export  ## download prices and regenerate the site's JSON

fetch:
	$(PY) -m src.fetch

export:
	$(PY) -m src.export

test:
	$(PY) -m pytest -q

notebook:           ## re-run the notebook in place
	$(PY) -m jupyter nbconvert --to notebook --execute --inplace notebooks/analysis.ipynb

web:                ## production build of the site
	cd web && npm ci && npm run build

dev:                ## local dev server
	cd web && npm run dev
