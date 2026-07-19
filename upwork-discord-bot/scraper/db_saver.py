# scraper/db_saver.py
"""
Handles saving jobs to the database for UpworkScraper.
"""

def save_jobs_to_db(jobs_data):
    """Save jobs to database with corrected field mapping and proper data types"""
    from db.database import SessionLocal
    from db.models import Job
    import datetime
    try:
        session = SessionLocal()
        saved_count = 0
        for job in jobs_data:
            try:
                # Gather available columns on the model
                from sqlalchemy import inspect
                mapper = inspect(Job)
                column_names = [column.name for column in mapper.columns]

                job_fields = {
                    "job_id": job["id"],
                    "title": job["title"],
                    "budget": job["budget_numeric"],
                    "client": job["client"]
                }
                
                if 'description' in column_names:
                    job_fields["description"] = job.get("description", "")
                
                if 'skills' in column_names and 'skills' in job:
                    if isinstance(job["skills"], list):
                        job_fields["skills"] = ", ".join(job["skills"])
                    else:
                        job_fields["skills"] = str(job["skills"])

                if 'posted_at' in column_names and 'createdDateTime' in job:
                    try:
                        # Parse ISO timestamp
                        dt_str = job["createdDateTime"].replace('Z', '')
                        job_fields["posted_at"] = datetime.datetime.fromisoformat(dt_str)
                    except Exception as dt_err:
                        print(f"Error parsing date {job['createdDateTime']}: {dt_err}")

                # Check if job already exists by job_id (unique key)
                existing_job = session.query(Job).filter_by(job_id=job["id"]).first()
                if existing_job:
                    # Update fields
                    for key, val in job_fields.items():
                        setattr(existing_job, key, val)
                else:
                    # Insert new job
                    db_job = Job(**job_fields)
                    session.add(db_job)
                
                saved_count += 1
            except Exception as e:
                print(f"Error saving job to DB: {e}")
                print(f"Job data: {job.get('id', 'Unknown')} - {job.get('title', 'No title')}")
                continue
        session.commit()
        session.close()
        print(f"Saved {saved_count} jobs to database")
    except Exception as e:
        print(f"Database error: {e}")
        print(f"Job model columns: {list(Job.__table__.columns.keys()) if hasattr(Job, '__table__') else 'Unknown'}")
        if 'session' in locals():
            session.rollback()
            session.close()
