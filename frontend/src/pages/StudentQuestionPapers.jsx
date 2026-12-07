
import { useEffect, useState } from "react";

const API = "http://localhost:5000/api/question-papers";
const SERVER_URL = "http://localhost:5000";

function StudentQuestionPapers() {
  const [questionPapers, setQuestionPapers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchQuestionPapers = async () => {
      try {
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
            data.message || "Unable to load question papers."
          );
        }

        setQuestionPapers(data.questionPapers || []);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchQuestionPapers();
  }, []);

  const getFileUrl = (filePath) => {
    if (!filePath) return "";

    if (filePath.startsWith("http")) {
      return filePath;
    }

    return `${SERVER_URL}/${filePath
      .replace(/\\/g, "/")
      .replace(/^\/+/, "")}`;
  };

  if (loading) {
    return <p>Loading question papers...</p>;
  }

  if (error) {
    return <p className="student-study-error">{error}</p>;
  }

  return (
    <section className="student-study-section">
      <h2>📝 Question Papers</h2>

      {questionPapers.length === 0 ? (
        <p>No question papers available for your examination yet.</p>
      ) : (
        <div className="student-study-list">
          {questionPapers.map((item) => {
            const fileUrl = getFileUrl(item.filePath);

            return (
              <div className="student-study-card" key={item._id}>
                <h3>{item.title}</h3>

                <p>
                  <strong>Dance Style:</strong> {item.danceStyle}
                </p>

                <p>
                  <strong>Exam:</strong> {item.examYear}
                </p>

                <p>
                  <strong>Type:</strong> {item.type}
                </p>

                {item.externalUrl ? (
                  <a
                    href={item.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open Question Paper
                  </a>
                ) : fileUrl ? (
                  <a
                    href={fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    View / Download Question Paper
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

export default StudentQuestionPapers;
