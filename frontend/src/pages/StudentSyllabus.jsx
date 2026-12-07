
import { useEffect, useState } from "react";

const API = "http://localhost:5000/api/syllabus";
const SERVER_URL = "http://localhost:5000";

function StudentSyllabus() {
  const [syllabuses, setSyllabuses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchSyllabus = async () => {
      try {
        setLoading(true);
        setError("");

        const token = localStorage.getItem("token");

        const response = await fetch(API, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || "Unable to load syllabus."
          );
        }

        setSyllabuses(data.syllabuses || []);
      } catch (err) {
        setError(err.message || "Something went wrong.");
      } finally {
        setLoading(false);
      }
    };

    fetchSyllabus();
  }, []);

  const getFileUrl = (filePath) => {
    if (!filePath) return "";

    if (filePath.startsWith("http")) {
      return filePath;
    }

    return `${SERVER_URL}/${filePath.replace(/\\/g, "/").replace(/^\/+/, "")}`;
  };

  if (loading) {
    return <div className="student-study-loading">Loading syllabus...</div>;
  }

  if (error) {
    return <div className="student-study-error">{error}</div>;
  }

  return (
    <section className="student-study-section">
      <h2>📚 Syllabus</h2>

      {syllabuses.length === 0 ? (
        <p>No syllabus available for your examination yet.</p>
      ) : (
        <div className="student-study-list">
          {syllabuses.map((item) => {
            const fileUrl = getFileUrl(item.filePath);

            return (
              <div className="student-study-card" key={item._id}>
                <h3>{item.syllabusTitle}</h3>

                <p>
                  <strong>Dance Style:</strong> {item.danceStyle}
                </p>

                <p>
                  <strong>Exam:</strong> {item.examYear}
                </p>

                <p>
                  <strong>Type:</strong> {item.syllabusType}
                </p>

                {item.externalUrl ? (
                  <a
                    href={item.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    View Syllabus
                  </a>
                ) : fileUrl ? (
                  <a
                    href={fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    View / Download Syllabus
                  </a>
                ) : (
                  <p>No file or external link available.</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default StudentSyllabus;
