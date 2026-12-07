
import { useEffect, useState } from "react";

const API = "http://localhost:5000/api/resources";
const SERVER_URL = "http://localhost:5000";

function StudentResources() {
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchResources = async () => {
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
            data.message || "Unable to load resources."
          );
        }

        setResources(data.resources || []);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchResources();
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
    return <p>Loading resources...</p>;
  }

  if (error) {
    return <p className="student-study-error">{error}</p>;
  }

  return (
    <section className="student-study-section">
      <h2>📂 Study Resources</h2>

      {resources.length === 0 ? (
        <p>No resources available for your examination yet.</p>
      ) : (
        <div className="student-study-list">
          {resources.map((item) => {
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
                  <strong>Resource Type:</strong> {item.type}
                </p>

                {item.externalUrl ? (
                  <a
                    href={item.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open Resource
                  </a>
                ) : fileUrl ? (
                  <a
                    href={fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    View / Download Resource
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

export default StudentResources;
