"use client";
import Image from "next/image";
import { useParams } from "next/navigation";
import { useState } from "react";

import { courses } from "@/app/lib/courses"; 
import Link from "next/link";

export default function CourseDetails() {
  const params = useParams();
  const courseId = parseInt(params.id);
  const course = courses.find((c) => c.id === courseId);

  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    phone: "",
  });

  if (!course) {
    return <div className="max-w-6xl mx-auto px-8 py-10">Course not found.</div>;
  }

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    alert("Enrollment submitted successfully!");
    setShowForm(false);
  };

  // Dynamic preset message encoded for WhatsApp
  const whatsappMessage = encodeURIComponent(
    `Hello Scippra, I am interested in enrolling in the course "${course.title}". I would also like to request an installment payment plan.`
  );

  return (
    <div className="bg-white">
      <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
        <h1 className="text-4xl font-bold text-black mb-2">{course.title}</h1>
        <div className="flex items-center text-sm text-gray-500 mb-6">
          <span>({course.ratings} ratings)</span>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">
            <Image
              src={course.img}
              alt="course Image"
              width={800}
              height={450}
              className="w-full object-cover rounded-lg mb-8"
            />

            <section className="mb-12">
              <h2 className="text-2xl font-bold text-black mb-4">About</h2>
              <p className="text-gray-600">{course.desc}</p>
            </section>

            {course.whoFor && (
              <section className="mb-12">
                <h2 className="text-2xl font-bold text-black mb-4">Who should learn AI prompt engineering</h2>
                <ul className="list-disc list-inside space-y-2 text-gray-600">
                  {course.whoFor.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              </section>
            )}

            {course.outcomes && (
              <section className="mb-12">
                <h2 className="text-2xl font-bold text-black mb-4">What you will be able to do</h2>
                <p className="text-gray-600 mb-4">By the end of this AI prompt engineering in Port Harcourt course, you will be able to:</p>
                <ul className="grid md:grid-cols-2 gap-4 text-gray-600">
                  {course.outcomes.map((item, index) => (
                    <li key={index} className="flex items-start">
                      <span className="mr-2 text-red-500">✔</span>
                      {item}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className="mb-12">
              <h2 className="text-2xl font-bold text-black mb-4">What you'll learn</h2>
              <ul className="grid md:grid-cols-2 gap-4 text-gray-600">
                {course.syllabus.map((item, index) => (
                  <li key={index} className="flex items-start">
                    <span className="mr-2 text-red-500">✔</span>
                    {item}
                  </li>
                ))}
              </ul>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold text-black">Course content</h2>
              <div className=" rounded-lg overflow-hidden">
                {course.syllabus.map((item, index) => (
                  <div key={index} className=" last:border-b-0 p-4 text-gray-600">
                    <div className="flex justify-between">
                      <span>Section {index + 1}: {item}</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold text-black mb-4">Requirements</h2>
              <ul className="list-disc list-inside space-y-2 text-gray-600">
                {course.requirements.map((req, index) => (
                  <li key={index}>{req}</li>
                ))}
              </ul>
            </section>

            <section className="mb-12">
              <h2 className="text-2xl font-bold text-black mb-4">Description</h2>
              <p className="text-gray-600">{course.content}</p>
            </section>

            {course.earlyPrice && (
              <section className="mb-12">
                <h2 className="text-2xl font-bold text-black mb-4">Fee and how to join</h2>
                <p className="text-gray-600 mb-4">
                  The fee for AI prompt engineering in Port Harcourt is ₦{course.price.toLocaleString("en-NG")} for the full {course.duration} course. The first five students to enroll pay ₦{course.earlyPrice.toLocaleString("en-NG")}.
                </p>
                <p className="text-gray-600 mb-4">
                  Classes take place in Port Harcourt and online, so you can learn in our classroom or join from home. To enroll, send us a message on WhatsApp, call +234 905 998 7650 or email scippra@gmail.com.
                </p>
                <p className="text-gray-600">
                  Visit us at #2 Salvation Close, off 114 Rumpokwu Eneka Road, Port Harcourt.
                </p>
              </section>
            )}

            <section className="mb-12">
              <div className="flex flex-col md:flex-row gap-2 items-center">
                <div className="flex flex-col items-center">
                  <div className="bg-gray-300 rounded-full flex items-center justify-center mr-3">
                    <Image 
                      src={course.profilepic || "/teachers/default.png"}
                      alt="Instructor Avatar"
                      width={254}
                      height={254}
                      className="w-50 h-50 rounded-full object-cover"
                    />   
                  </div>
                  <h2 className="text-2xl font-bold text-black mb-3 md:mb-4 text-center md:text-start">Instructor</h2>
                </div>
                <div className="text-center md:text-start">
                  <h3 className="text-xl font-semibold text-black">{course.tutor}</h3>
                  <p className="text-gray-600">{course.instructorBio}</p>
                </div>
              </div>
            </section>
          </div>

          {/* SIDEBAR BOX */}
          <div className="lg:col-span-1">
            <div className="sticky top-4 border rounded-lg overflow-hidden shadow-lg bg-white">
              <Image
                src={course.img}
                alt={course.title}
                width={400}
                height={225}
                className="w-full object-cover"
              />

              <div className="p-6">
                <h3 className="text-lg font-semibold text-black mb-4">
                  This course includes:
                </h3>

                <ul className="space-y-4 text-gray-600 text-sm border-b pb-6">
                  <li className="flex items-center gap-3">
                    <i className="bi bi-clock text-red-500 text-lg"></i>
                    <div>
                      <p className="font-medium">Duration</p>
                      <p className="text-gray-500">{course.duration}</p>
                    </div>
                  </li>
                  <li className="flex items-center gap-3">
                    <i className="bi bi-cash text-red-500 text-lg"></i>
                    <div>
                      <p className="font-medium">Tuition</p>
                      <p className="text-gray-500">₦{course.price.toLocaleString("en-NG")}</p>
                    </div>
                  </li>

                  <li className="flex items-center gap-3">
                    <i className="bi bi-book text-red-500 text-lg"></i>
                    <div>
                      <p className="font-medium">Subject</p>
                      <p className="text-gray-500">{course.title}</p>
                    </div>
                  </li>

                  <li className="flex items-center gap-3">
                    <i className="bi bi-award text-red-500 text-lg"></i>
                    <div>
                      <p className="font-medium">Certificate</p>
                      <p className="text-gray-500">Yes</p>
                    </div>
                  </li>

                  <li className="flex items-center gap-3">
                    <i className="bi bi-globe text-red-500 text-lg"></i>
                    <div>
                      <p className="font-medium">Language</p>
                      <p className="text-gray-500">English</p>
                    </div>
                  </li>

                  <li className="flex items-center gap-3">
                    <i className="bi bi-easel text-red-500 text-lg"></i>
                    <div>
                      <p className="font-medium">Mode of Learning</p>
                      <p className="text-gray-500">Online/On-site</p>
                    </div>
                  </li>
                </ul>

                {/* NEW: Installment Option Callout Info Card */}
                <div className="mt-5 p-3.5 bg-gray-50 rounded-xl border border-emerald-100 flex items-start gap-2.5">
                  <span className="text-base mt-0.5">💳</span>
                  <div>
                    <h4 className="text-xs font-bold text-emerald-950 uppercase tracking-wide">
                      Flexible Installments Available
                    </h4>
                    <p className="text-xs text-gray-700 mt-1 leading-relaxed">
                      Don't let tuition hold you back. You can split payments structured across your program duration.
                    </p>
                  </div>
                </div>

                <Link href={`https://wa.me/2349059987650?text=${whatsappMessage}`}>
                  <button
                    className="w-full bg-red-500 text-white py-3 px-6 rounded-md hover:bg-red-600 transition mt-4 font-semibold text-center tracking-wide"
                  >
                    Enroll Now
                  </button>
                </Link>
              </div>
            </div>
          </div>

        </div>

        {course.id === 6 && (
          <section className="mt-4 mb-8">
            <div className="bg-slate-50 border border-gray-100 rounded-2xl px-6 py-10 md:px-10">
              <div className="text-center max-w-2xl mx-auto mb-8">
                <span className="inline-block bg-red-600/10 text-red-600 text-xs font-bold uppercase tracking-widest px-3 py-1.5 rounded-full mb-4">
                  Made by our students
                </span>
                <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
                  See what our students are creating
                </h2>
                <p className="text-gray-600 leading-relaxed">
                  These videos were made by our students while learning with us, from fun lessons for children to full movie trailers. When you learn here, you build real things too.
                </p>
              </div>
              <div className="grid gap-6 md:grid-cols-2">
                <div className="md:col-span-2 bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                  <video controls controlsList="nodownload" disablePictureInPicture preload="metadata" playsInline className="w-full aspect-video bg-black" src="/videos/students-mia-chloe.mp4" />
                  <div className="p-5">
                    <h3 className="text-lg font-bold text-gray-900">Mia and Chloe teach and play</h3>
                    <p className="text-gray-600 text-sm mt-1">Fun learning videos made by our students, full of maths, colours and laughter.</p>
                  </div>
                </div>
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                  <video controls controlsList="nodownload" disablePictureInPicture preload="metadata" playsInline className="w-full aspect-video bg-black" src="/videos/velmora-trailer.mp4" />
                  <div className="p-5">
                    <h3 className="text-lg font-bold text-gray-900">Velmora</h3>
                    <p className="text-gray-600 text-sm mt-1">A romance thriller trailer made by our students.</p>
                  </div>
                </div>
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                  <video controls controlsList="nodownload" disablePictureInPicture preload="metadata" playsInline className="w-full aspect-video bg-black" src="/videos/narivelle-trailer.mp4" />
                  <div className="p-5">
                    <h3 className="text-lg font-bold text-gray-900">Narivelle</h3>
                    <p className="text-gray-600 text-sm mt-1">A story trailer made by our students.</p>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
